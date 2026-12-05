use rand::RngCore;
use serde_json::{json, Value};
use std::{
    io::{Read, Write},
    net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener, TcpStream},
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    thread,
    time::Duration,
};
use tauri::{AppHandle, Manager};

const MAX_BODY: usize = 24 * 1024;

fn reply(mut stream: TcpStream, status: &str, result: Value) {
    let body = serde_json::to_vec(&result).unwrap_or_else(|_| b"{\"success\":false,\"error\":\"serialization failed\"}".to_vec());
    let headers = format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n", body.len());
    let _ = stream.write_all(headers.as_bytes());
    let _ = stream.write_all(&body);
}

fn err(message: impl Into<String>) -> Value {
    json!({"success": false, "error": message.into()})
}

fn app_data_path(app: &AppHandle, relative: &str) -> Result<PathBuf, String> {
    let root = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let path = root.join(relative);
    if !path.starts_with(&root) { return Err("Invalid app-data path.".into()); }
    Ok(path)
}

fn read_app_data(app: &AppHandle, relative: &str) -> Result<Option<String>, String> {
    match std::fs::read_to_string(app_data_path(app, relative)?) {
        Ok(value) => Ok(Some(value)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

fn workspace_root(app: &AppHandle) -> Result<PathBuf, String> {
    let root = app.path().app_data_dir().map_err(|e| e.to_string())?.join("workspace");
    std::fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    root.canonicalize().map_err(|e| e.to_string())
}

fn safe_workspace_path(root: &Path, raw: &str) -> Result<PathBuf, String> {
    let normalized = raw.replace('\\', "/");
    if normalized.starts_with('/') || normalized.starts_with("//") || normalized.as_bytes().get(1) == Some(&b':') {
        return Err("Absolute paths are not allowed.".into());
    }
    let mut path = root.to_path_buf();
    for component in Path::new(&normalized).components() {
        match component {
            std::path::Component::Normal(part) => path.push(part),
            std::path::Component::CurDir => {},
            _ => return Err("Invalid workspace path.".into()),
        }
        if path.exists() {
            path = path.canonicalize().map_err(|e| e.to_string())?;
            if !path.starts_with(root) { return Err("Workspace path escapes the managed workspace.".into()); }
        }
    }
    if !path.starts_with(root) { return Err("Workspace path escapes the managed workspace.".into()); }
    Ok(path)
}

fn list_workspace(app: &AppHandle, relative: &str) -> Result<Value, String> {
    let root = workspace_root(app)?;
    let dir = safe_workspace_path(&root, relative)?;
    if !dir.is_dir() { return Err("Workspace directory not found.".into()); }
    let mut entries = Vec::new();
    for entry in std::fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().into_owned();
        let kind = entry.file_type().map_err(|e| e.to_string())?;
        entries.push(json!({
            "name": name,
            "path": if relative.is_empty() { name.clone() } else { format!("{relative}/{name}") },
            "is_directory": kind.is_dir()
        }));
    }
    entries.sort_by(|a,b| b["is_directory"].as_bool().cmp(&a["is_directory"].as_bool()).then(a["name"].as_str().cmp(&b["name"].as_str())));
    Ok(json!({"path": relative, "entries": entries}))
}

fn search_workspace(root: &Path, directory: &Path, query: &str, output: &mut Vec<Value>, depth: usize) {
    if depth > 8 || output.len() >= 50 { return; }
    let Ok(entries) = std::fs::read_dir(directory) else { return; };
    for item in entries.flatten() {
        if output.len() >= 50 { break; }
        let path = item.path();
        if let Ok(relative) = path.strip_prefix(root) {
            let name = item.file_name().to_string_lossy().to_lowercase();
            if name.contains(query) {
                output.push(json!({"path": relative.to_string_lossy().replace('\\', "/"), "kind": if path.is_dir() {"directory"} else {"file"}}));
            }
            if path.is_dir() { search_workspace(root, &path, query, output, depth + 1); }
        }
    }
}

fn dispatch(app: &AppHandle, command: &str, args: &Value) -> Value {
    match command {
        "status" => json!({"success": true, "data": {"app":"ImRabo","bridge":"running","version":env!("CARGO_PKG_VERSION"),"platform":std::env::consts::OS}}),
        "doctor" => {
            let workspace = app.path().app_data_dir().map(|p| p.join("workspace").exists()).unwrap_or(false);
            json!({"success":true,"data":{"bridge":"ok","workspace_directory_exists":workspace,"credentials":"managed by desktop secure storage"}})
        }
        "agents.list" => {
            let agents = read_app_data(app, "data/agents.json").ok().flatten()
                .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok()).unwrap_or_else(|| vec![json!({"id":"default","name":"ImRabo Agent","description":"Primary assistant","enabled":true})]);
            json!({"success":true,"data":{"agents":agents.into_iter().map(|a| json!({
                "id":a.get("id").cloned().unwrap_or(Value::Null),
                "name":a.get("name").cloned().unwrap_or(Value::Null),
                "description":a.get("description").cloned().unwrap_or(Value::Null),
                "enabled":a.get("enabled").cloned().unwrap_or(json!(true))
            })).collect::<Vec<_>>()}})
        }
        "models.list" => {
            let models = read_app_data(app, "data/model-profiles.json").ok().flatten()
                .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok()).unwrap_or_default();
            let settings = read_app_data(app, "data/settings.json").ok().flatten()
                .and_then(|s| serde_json::from_str::<Value>(&s).ok()).unwrap_or(Value::Null);
            json!({"success":true,"data":{
                "active_model_id":settings.get("selectedModelConfigId").cloned().unwrap_or(Value::Null),
                "models":models.iter().map(|m| json!({
                    "id":m.get("id").cloned().unwrap_or(Value::Null),
                    "name":m.get("displayName").cloned().unwrap_or(m.get("modelId").cloned().unwrap_or(Value::Null)),
                    "provider_id":m.get("providerId").cloned().unwrap_or(Value::Null),
                    "model_id":m.get("modelId").cloned().unwrap_or(Value::Null),
                    "enabled":m.get("enabled").cloned().unwrap_or(json!(true))
                })).collect::<Vec<_>>()
            }})
        }
        "providers.list" => {
            let providers = read_app_data(app, "data/providers.json").ok().flatten()
                .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok()).unwrap_or_default();
            let active = read_app_data(app, "data/active-provider.json").ok().flatten()
                .and_then(|s| serde_json::from_str::<Value>(&s).ok()).unwrap_or(Value::Null);
            json!({"success":true,"data":{
                "active_provider_id":active,
                "providers":providers.iter().map(|p| json!({
                    "id":p.get("id").cloned().unwrap_or(Value::Null),
                    "name":p.get("name").cloned().unwrap_or(Value::Null),
                    "base_url":p.get("baseUrl").cloned().unwrap_or(Value::Null),
                    "model":p.get("model").cloned().unwrap_or(Value::Null),
                    "configured":p.get("configured").cloned().unwrap_or(json!(false))
                })).collect::<Vec<_>>()
            }})
        }
        "workspace.list" => {
            let path = args.get("path").and_then(Value::as_str).unwrap_or("");
            match list_workspace(app, path) { Ok(data) => json!({"success":true,"data":data}), Err(e) => err(e) }
        }
        "workspace.read" => {
            let Some(path) = args.get("path").and_then(Value::as_str).filter(|s| !s.is_empty()) else { return err("path is required."); };
            let result = workspace_root(app).and_then(|root| safe_workspace_path(&root, path))
                .and_then(|file| if file.is_file() { std::fs::read_to_string(file).map_err(|e|e.to_string()) } else { Err("Workspace file not found.".into()) });
            match result { Ok(content) => json!({"success":true,"data":{"path":path,"content":content}}), Err(e) => err(e) }
        }
        "workspace.search" => {
            let Some(query) = args.get("query").and_then(Value::as_str).filter(|s| !s.trim().is_empty()) else { return err("query is required."); };
            let path = args.get("path").and_then(Value::as_str).unwrap_or("");
            match workspace_root(app).and_then(|root| safe_workspace_path(&root, path).map(|dir|(root,dir))) {
                Ok((root,dir)) => {
                    if !dir.is_dir() { return err("Workspace directory not found."); }
                    let mut matches = Vec::new();
                    search_workspace(&root, &dir, &query.to_lowercase(), &mut matches, 0);
                    json!({"success":true,"data":{"matches":matches}})
                },
                Err(e) => err(e)
            }
        }
        "model.use" => {
            let Some(id) = args.get("id").and_then(Value::as_str) else { return err("id is required."); };
            let profiles = read_app_data(app, "data/model-profiles.json").ok().flatten()
                .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok()).unwrap_or_default();
            let Some(profile) = profiles.iter().find(|m| m.get("id").and_then(Value::as_str)==Some(id) && m.get("enabled").and_then(Value::as_bool).unwrap_or(true)) else { return err("Enabled model profile not found."); };
            let provider = profile.get("providerId").and_then(Value::as_str).unwrap_or("");
            let Ok(root) = app.path().app_data_dir() else { return err("Unable to resolve application data directory."); };
            let settings_path = root.join("data/settings.json");
            let mut settings = read_app_data(app, "data/settings.json").ok().flatten().and_then(|s|serde_json::from_str::<Value>(&s).ok()).unwrap_or(json!({}));
            settings["selectedModelConfigId"] = json!(id);
            settings["selectedProviderId"] = json!(provider);
            let active = serde_json::to_vec(provider).unwrap_or_default();
            if let Err(e) = atomic_write(&settings_path, settings.to_string().as_bytes()) { return err(e); }
            if let Err(e) = atomic_write(&root.join("data/active-provider.json"), &active) { return err(e); }
            json!({"success":true,"data":{"active_model_id":id,"provider_id":provider}})
        }
        "providers.test" => {
            let Some(id) = args.get("id").and_then(Value::as_str) else { return err("id is required."); };
            let providers = read_app_data(app, "data/providers.json").ok().flatten().and_then(|s|serde_json::from_str::<Vec<Value>>(&s).ok()).unwrap_or_default();
            let Some(p) = providers.iter().find(|p| p.get("id").and_then(Value::as_str)==Some(id)) else { return err("Provider not found."); };
            let base = p.get("baseUrl").and_then(Value::as_str).unwrap_or("").trim_end_matches('/');
            if !(base.starts_with("https://") || base.starts_with("http://localhost") || base.starts_with("http://127.0.0.1")) { return err("Provider must use HTTPS or loopback HTTP."); }
            #[cfg(windows)]
            let secret = keyring::Entry::new("com.imrabo.desktop", &format!("provider:{id}")).ok().and_then(|entry|entry.get_password().ok());
            #[cfg(not(windows))]
            let secret: Option<String> = None;
            let agent = ureq::Agent::new_with_defaults();
            let mut request = agent.get(&format!("{base}/models"));
            if let Some(secret) = secret { request = request.header("Authorization", &format!("Bearer {secret}")); }
            match request.call() {
                Ok(mut response) => {
                    let body: Value = response.body_mut().read_json().unwrap_or(Value::Null);
                    let models = body.get("data").and_then(Value::as_array).cloned().unwrap_or_default()
                        .into_iter().filter_map(|v|v.get("id").and_then(Value::as_str).map(str::to_owned)).collect::<Vec<_>>();
                    json!({"success":true,"data":{"provider_id":id,"reachable":true,"models":models}})
                }
                Err(e) => err(format!("Provider test failed: {e}"))
            }
        }
        "agent.run" => err("Agent execution is unavailable until the renderer runtime is attached to the bridge. Use the desktop chat for agent runs."),
        "exec.list" | "exec.show" | "exec.cancel" => err("Execution tracking is not available in this initial bridge."),
        _ => err("Unknown command. Run imrabo --help."),
    }
}

fn atomic_write(path: &Path, content: &[u8]) -> Result<(), String> {
    let parent = path.parent().ok_or("Invalid data path.")?;
    std::fs::create_dir_all(parent).map_err(|e|e.to_string())?;
    let temp = path.with_extension("cli.tmp");
    std::fs::write(&temp, content).map_err(|e|e.to_string())?;
    std::fs::rename(temp, path).map_err(|e|e.to_string())
}

fn handle(mut stream: TcpStream, app: AppHandle, token: String) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let mut bytes = Vec::new();
    let mut chunk = [0u8;1024];
    let header_end;
    loop {
        match stream.read(&mut chunk) {
            Ok(0) => return,
            Ok(n) => {
                bytes.extend_from_slice(&chunk[..n]);
                if bytes.len() > MAX_BODY + 8192 { reply(stream,"413 Payload Too Large",err("Request too large.")); return; }
                if let Some(i)=bytes.windows(4).position(|v|v==b"\r\n\r\n") { header_end=i+4; break; }
            },
            Err(_) => return,
        }
    }
    let headers=String::from_utf8_lossy(&bytes[..header_end]);
    let mut lines=headers.lines();
    if lines.next().unwrap_or("")!="POST /v1/command HTTP/1.1" && lines.next().unwrap_or("")!="POST /v1/command HTTP/1.0" {
        reply(stream,"404 Not Found",err("Unknown endpoint.")); return;
    }
    let mut client_token="";
    let mut length=0usize;
    for line in lines {
        if let Some((key,value))=line.split_once(':') {
            if key.eq_ignore_ascii_case("x-imrabo-token") { client_token=value.trim(); }
            if key.eq_ignore_ascii_case("content-length") { length=value.trim().parse().unwrap_or(usize::MAX); }
        }
    }
    if client_token!=token { reply(stream,"401 Unauthorized",err("Invalid desktop bridge token.")); return; }
    if length>MAX_BODY { reply(stream,"413 Payload Too Large",err("Request body exceeds the limit.")); return; }
    while bytes.len()-header_end<length {
        match stream.read(&mut chunk) { Ok(0)=>return, Ok(n)=>bytes.extend_from_slice(&chunk[..n]), Err(_)=>return }
    }
    let request: Value=match serde_json::from_slice(&bytes[header_end..header_end+length]) { Ok(v)=>v,Err(_)=>{reply(stream,"400 Bad Request",err("Invalid JSON."));return;} };
    let command=request.get("command").and_then(Value::as_str).unwrap_or("");
    let args=&request["args"];
    let result=dispatch(&app,command,args);
    let status=if result["success"].as_bool()==Some(true) {"200 OK"} else {"400 Bad Request"};
    reply(stream,status,result);
}

pub fn start(app: &AppHandle) -> Result<SocketAddr,String> {
    let listener=TcpListener::bind(SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST),0)).map_err(|e|e.to_string())?;
    listener.set_nonblocking(true).map_err(|e|e.to_string())?;
    let address=listener.local_addr().map_err(|e|e.to_string())?;
    let mut random=[0u8;32];
    rand::thread_rng().fill_bytes(&mut random);
    let token=random.iter().map(|b|format!("{b:02x}")).collect::<String>();
    let handle=app.clone();
    let worker_token=token.clone();
    thread::spawn(move || loop {
        match listener.accept() {
            Ok((stream,peer)) if peer.ip().is_loopback()=>handle(stream,handle.clone(),worker_token.clone()),
            Ok((mut stream,_))=>reply(stream,"403 Forbidden",err("Loopback clients only.")),
            Err(e) if e.kind()==std::io::ErrorKind::WouldBlock=>thread::sleep(Duration::from_millis(75)),
            Err(_)=>break,
        }
    });
    let config=app.path().app_config_dir().map_err(|e|e.to_string())?.join("cli-bridge.json");
    atomic_write(&config,&serde_json::to_vec(&json!({"host":"127.0.0.1","port":address.port(),"token":token})).map_err(|e|e.to_string())?)?;
    Ok(address)
}
