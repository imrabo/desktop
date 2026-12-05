
use rand::RngCore;
use serde_json::{json, Value};
use std::{
    io::{Read, Write},
    net::{Ipv4Addr, SocketAddrV4, TcpListener, TcpStream},
    path::{Path, PathBuf},
    thread,
    time::Duration,
};
use tauri::{AppHandle, Manager};

const MAX_BODY: usize = 24 * 1024;

fn error(message: impl Into<String>) -> Value {
    json!({
        "success": false,
        "error": message.into()
    })
}

fn send(mut stream: TcpStream, status: &str, body: Value) {
    let payload = serde_json::to_vec(&body).unwrap_or_default();

    let header = format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: application/json\r\n\
         Content-Length: {}\r\n\
         Connection: close\r\n\
         Cache-Control: no-store\r\n\
         \r\n",
        payload.len()
    );

    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(&payload);
}

fn app_path(app: &AppHandle, relative: &str) -> Result<PathBuf, String> {
    let root = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;

    let path = root.join(relative);

    if !path.starts_with(&root) {
        return Err("Invalid application data path.".into());
    }

    Ok(path)
}

fn read_data(
    app: &AppHandle,
    relative: &str,
) -> Result<Option<String>, String> {
    match std::fs::read_to_string(app_path(app, relative)?) {
        Ok(content) => Ok(Some(content)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

fn workspace_root(app: &AppHandle) -> Result<PathBuf, String> {
    let root = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("workspace");

    std::fs::create_dir_all(&root).map_err(|e| e.to_string())?;

    root.canonicalize().map_err(|e| e.to_string())
}

fn safe_path(root: &Path, raw: &str) -> Result<PathBuf, String> {
    let normalized = raw.replace('\\', "/");

    if normalized.starts_with('/')
        || normalized.as_bytes().get(1) == Some(&b':')
    {
        return Err("Absolute paths are not allowed.".into());
    }

    let mut path = root.to_path_buf();

    for part in Path::new(&normalized).components() {
        match part {
            std::path::Component::Normal(value) => path.push(value),
            std::path::Component::CurDir => {}
            _ => return Err("Invalid workspace path.".into()),
        }

        if path.exists() {
            path = path.canonicalize().map_err(|e| e.to_string())?;

            if !path.starts_with(root) {
                return Err(
                    "Workspace path escapes the managed workspace.".into()
                );
            }
        }
    }

    if !path.starts_with(root) {
        return Err("Workspace path escapes the managed workspace.".into());
    }

    Ok(path)
}

fn list_workspace(
    app: &AppHandle,
    relative: &str,
) -> Result<Value, String> {
    let root = workspace_root(app)?;
    let dir = safe_path(&root, relative)?;

    if !dir.is_dir() {
        return Err("Workspace directory not found.".into());
    }

    let mut entries = Vec::new();

    for entry in std::fs::read_dir(dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;

        let name = entry.file_name().to_string_lossy().into_owned();

        let is_dir = entry
            .file_type()
            .map_err(|e| e.to_string())?
            .is_dir();

        entries.push(json!({
            "name": name,
            "path": if relative.is_empty() {
                name.clone()
            } else {
                format!("{relative}/{name}")
            },
            "is_directory": is_dir
        }));
    }

    entries.sort_by(|a, b| {
        b["is_directory"]
            .as_bool()
            .cmp(&a["is_directory"].as_bool())
            .then(
                a["name"]
                    .as_str()
                    .cmp(&b["name"].as_str())
            )
    });

    Ok(json!({
        "path": relative,
        "entries": entries
    }))
}

fn search_names(
    root: &Path,
    dir: &Path,
    query: &str,
    out: &mut Vec<Value>,
    depth: usize,
) {
    if depth > 8 || out.len() >= 50 {
        return;
    }

    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };

    for entry in entries.flatten() {
        if out.len() >= 50 {
            break;
        }

        let path = entry.path();

        if let Ok(relative) = path.strip_prefix(root) {
            let name = entry
                .file_name()
                .to_string_lossy()
                .to_lowercase();

            if name.contains(query) {
                out.push(json!({
                    "path": relative
                        .to_string_lossy()
                        .replace('\\', "/"),
                    "kind": if path.is_dir() {
                        "directory"
                    } else {
                        "file"
                    }
                }));
            }

            if path.is_dir() {
                search_names(
                    root,
                    &path,
                    query,
                    out,
                    depth + 1,
                );
            }
        }
    }
}

fn atomic_write(
    path: &Path,
    content: &[u8],
) -> Result<(), String> {
    let parent = path.parent().ok_or("Invalid path.")?;

    std::fs::create_dir_all(parent)
        .map_err(|e| e.to_string())?;

    let temp = path.with_extension("cli.tmp");

    std::fs::write(&temp, content)
        .map_err(|e| e.to_string())?;

    std::fs::rename(temp, path)
        .map_err(|e| e.to_string())
}

fn dispatch(
    app: &AppHandle,
    command: &str,
    args: &Value,
) -> Value {
    match command {
        "status" => {
            json!({
                "success": true,
                "data": {
                    "app": "ImRabo",
                    "bridge": "running",
                    "version": env!("CARGO_PKG_VERSION"),
                    "platform": std::env::consts::OS
                }
            })
        }

        "doctor" => {
            json!({
                "success": true,
                "data": {
                    "bridge": "ok",
                    "workspace_directory_exists": app
                        .path()
                        .app_data_dir()
                        .map(|p| p.join("workspace").exists())
                        .unwrap_or(false),
                    "credentials": "managed by desktop secure storage"
                }
            })
        }

        "agents.list" => {
            let agents = read_data(app, "data/agents.json")
                .ok()
                .flatten()
                .and_then(|s| {
                    serde_json::from_str::<Vec<Value>>(&s).ok()
                })
                .unwrap_or_else(|| {
                    vec![json!({
                        "id": "default",
                        "name": "ImRabo Agent",
                        "description": "Primary assistant",
                        "enabled": true
                    })]
                });

            json!({
                "success": true,
                "data": {
                    "agents": agents.into_iter().map(|a| {
                        json!({
                            "id": a.get("id").cloned().unwrap_or(Value::Null),
                            "name": a.get("name").cloned().unwrap_or(Value::Null),
                            "description": a.get("description").cloned().unwrap_or(Value::Null),
                            "enabled": a.get("enabled").cloned().unwrap_or(json!(true))
                        })
                    }).collect::<Vec<_>>()
                }
            })
        }

        "models.list" => {
            let models = read_data(app, "data/model-profiles.json")
                .ok()
                .flatten()
                .and_then(|s| {
                    serde_json::from_str::<Vec<Value>>(&s).ok()
                })
                .unwrap_or_default();

            let settings = read_data(app, "data/settings.json")
                .ok()
                .flatten()
                .and_then(|s| serde_json::from_str::<Value>(&s).ok())
                .unwrap_or(Value::Null);

            json!({
                "success": true,
                "data": {
                    "active_model_id": settings
                        .get("selectedModelConfigId")
                        .cloned()
                        .unwrap_or(Value::Null),

                    "models": models.iter().map(|m| {
                        json!({
                            "id": m.get("id").cloned().unwrap_or(Value::Null),
                            "name": m.get("displayName")
                                .cloned()
                                .unwrap_or(
                                    m.get("modelId")
                                        .cloned()
                                        .unwrap_or(Value::Null)
                                ),
                            "provider_id": m.get("providerId")
                                .cloned()
                                .unwrap_or(Value::Null),
                            "model_id": m.get("modelId")
                                .cloned()
                                .unwrap_or(Value::Null),
                            "enabled": m.get("enabled")
                                .cloned()
                                .unwrap_or(json!(true))
                        })
                    }).collect::<Vec<_>>()
                }
            })
        }

        "providers.list" => {
            let providers = read_data(app, "data/providers.json")
                .ok()
                .flatten()
                .and_then(|s| {
                    serde_json::from_str::<Vec<Value>>(&s).ok()
                })
                .unwrap_or_default();

            let active = read_data(app, "data/active-provider.json")
                .ok()
                .flatten()
                .and_then(|s| serde_json::from_str::<Value>(&s).ok())
                .unwrap_or(Value::Null);

            json!({
                "success": true,
                "data": {
                    "active_provider_id": active,
                    "providers": providers.iter().map(|p| {
                        json!({
                            "id": p.get("id").cloned().unwrap_or(Value::Null),
                            "name": p.get("name").cloned().unwrap_or(Value::Null),
                            "base_url": p.get("baseUrl").cloned().unwrap_or(Value::Null),
                            "model": p.get("model").cloned().unwrap_or(Value::Null),
                            "configured": p.get("configured")
                                .cloned()
                                .unwrap_or(json!(false))
                        })
                    }).collect::<Vec<_>>()
                }
            })
        }

        "workspace.list" => {
            let path = args
                .get("path")
                .and_then(Value::as_str)
                .unwrap_or("");

            match list_workspace(app, path) {
                Ok(data) => json!({
                    "success": true,
                    "data": data
                }),
                Err(e) => error(e),
            }
        }

        "workspace.read" => {
            let Some(path) = args
                .get("path")
                .and_then(Value::as_str)
                .filter(|p| !p.is_empty())
            else {
                return error("path is required.");
            };

            let result = workspace_root(app)
                .and_then(|root| safe_path(&root, path))
                .and_then(|p| {
                    if p.is_file() {
                        std::fs::read_to_string(p)
                            .map_err(|e| e.to_string())
                    } else {
                        Err("Workspace file not found.".into())
                    }
                });

            match result {
                Ok(content) => json!({
                    "success": true,
                    "data": {
                        "path": path,
                        "content": content
                    }
                }),
                Err(e) => error(e),
            }
        }

        "workspace.search" => {
            let Some(query) = args
                .get("query")
                .and_then(Value::as_str)
                .filter(|s| !s.trim().is_empty())
            else {
                return error("query is required.");
            };

            let path = args
                .get("path")
                .and_then(Value::as_str)
                .unwrap_or("");

            match workspace_root(app)
                .and_then(|root| {
                    safe_path(&root, path).map(|dir| (root, dir))
                })
            {
                Ok((root, dir)) => {
                    if !dir.is_dir() {
                        return error("Workspace directory not found.");
                    }

                    let mut matches = Vec::new();

                    search_names(
                        &root,
                        &dir,
                        &query.to_lowercase(),
                        &mut matches,
                        0,
                    );

                    json!({
                        "success": true,
                        "data": {
                            "matches": matches
                        }
                    })
                }

                Err(e) => error(e),
            }
        }

        "model.use" => {
            let Some(id) = args.get("id").and_then(Value::as_str) else {
                return error("id is required.");
            };

            let profiles = read_data(app, "data/model-profiles.json")
                .ok()
                .flatten()
                .and_then(|s| {
                    serde_json::from_str::<Vec<Value>>(&s).ok()
                })
                .unwrap_or_default();

            let Some(profile) = profiles.iter().find(|m| {
                m.get("id").and_then(Value::as_str) == Some(id)
                    && m.get("enabled")
                        .and_then(Value::as_bool)
                        .unwrap_or(true)
            }) else {
                return error("Enabled model profile not found.");
            };

            let provider = profile
                .get("providerId")
                .and_then(Value::as_str)
                .unwrap_or("");

            let Ok(root) = app.path().app_data_dir() else {
                return error("Unable to resolve app data directory.");
            };

            let path = root.join("data/settings.json");

            let mut settings = read_data(app, "data/settings.json")
                .ok()
                .flatten()
                .and_then(|s| serde_json::from_str::<Value>(&s).ok())
                .unwrap_or(json!({}));

            settings["selectedModelConfigId"] = json!(id);
            settings["selectedProviderId"] = json!(provider);

            if let Err(e) = atomic_write(
                &path,
                settings.to_string().as_bytes(),
            ) {
                return error(e);
            }

            if let Err(e) = atomic_write(
                &root.join("data/active-provider.json"),
                serde_json::to_string(provider)
                    .unwrap_or_default()
                    .as_bytes(),
            ) {
                return error(e);
            }

            json!({
                "success": true,
                "data": {
                    "active_model_id": id,
                    "provider_id": provider
                }
            })
        }

        "providers.test" => {
            let Some(id) = args.get("id").and_then(Value::as_str) else {
                return error("id is required.");
            };

            let providers = read_data(app, "data/providers.json")
                .ok()
                .flatten()
                .and_then(|s| {
                    serde_json::from_str::<Vec<Value>>(&s).ok()
                })
                .unwrap_or_default();

            let Some(provider) = providers.iter().find(|p| {
                p.get("id").and_then(Value::as_str) == Some(id)
            }) else {
                return error("Provider not found.");
            };

            let base = provider
                .get("baseUrl")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim_end_matches('/');

            if !(base.starts_with("https://")
                || base.starts_with("http://localhost")
                || base.starts_with("http://127.0.0.1"))
            {
                return error(
                    "Provider URL must use HTTPS or loopback HTTP."
                );
            }

            #[cfg(windows)]
            let secret = keyring::Entry::new(
                "com.imrabo.desktop",
                &format!("provider:{id}"),
            )
            .ok()
            .and_then(|entry| entry.get_password().ok());

            #[cfg(not(windows))]
            let secret: Option<String> = None;

            // ureq 2.12.1 default HTTP agent.
            let agent = ureq::Agent::new();

            let url = format!("{base}/models");

            // In ureq 2.x, set() adds a request header.
            // header() is a getter and must not be used here.
            let request = match secret.as_deref() {
                Some(secret) => {
                    agent
                        .get(&url)
                        .set(
                            "Authorization",
                            &format!("Bearer {secret}"),
                        )
                }
                None => agent.get(&url),
            };

            match request.call() {
                Ok(response) => {
                    // ureq 2.x consumes the response body using into_string().
                    // body_mut() is not available in this version.
                    let raw_body = match response.into_string() {
                        Ok(body) => body,
                        Err(e) => {
                            return error(format!(
                                "Unable to read provider response: {e}"
                            ));
                        }
                    };

                    let body: Value = match serde_json::from_str(&raw_body) {
                        Ok(value) => value,
                        Err(e) => {
                            return error(format!(
                                "Provider returned invalid JSON: {e}"
                            ));
                        }
                    };

                    let models = body
                        .get("data")
                        .and_then(Value::as_array)
                        .cloned()
                        .unwrap_or_default()
                        .into_iter()
                        .filter_map(|v| {
                            v.get("id")
                                .and_then(Value::as_str)
                                .map(str::to_owned)
                        })
                        .collect::<Vec<_>>();

                    json!({
                        "success": true,
                        "data": {
                            "provider_id": id,
                            "reachable": true,
                            "models": models
                        }
                    })
                }

                Err(e) => {
                    error(format!("Provider test failed: {e}"))
                }
            }
        }

        _ => error("Unknown command. Run imrabo --help."),
    }
}

fn handle(
    mut stream: TcpStream,
    app: AppHandle,
    token: String,
) {
    let _ = stream.set_read_timeout(
        Some(Duration::from_secs(5)),
    );

    let mut bytes = Vec::new();
    let mut chunk = [0u8; 1024];

    let header_end;

    loop {
        match stream.read(&mut chunk) {
            Ok(0) => return,

            Ok(n) => {
                bytes.extend_from_slice(&chunk[..n]);

                if bytes.len() > MAX_BODY + 8192 {
                    send(
                        stream,
                        "413 Payload Too Large",
                        error("Request too large."),
                    );
                    return;
                }

                if let Some(i) = bytes
                    .windows(4)
                    .position(|w| w == b"\r\n\r\n")
                {
                    header_end = i + 4;
                    break;
                }
            }

            Err(_) => return,
        }
    }

    let headers = String::from_utf8_lossy(
        &bytes[..header_end],
    );

    let mut lines = headers.lines();

    if lines.next().unwrap_or("")
        != "POST /v1/command HTTP/1.1"
    {
        send(
            stream,
            "404 Not Found",
            error("Unknown endpoint."),
        );
        return;
    }

    let mut client_token = "";
    let mut length = 0usize;

    for line in lines {
        if let Some((key, value)) = line.split_once(':') {
            if key.eq_ignore_ascii_case("x-imrabo-token") {
                client_token = value.trim();
            }

            if key.eq_ignore_ascii_case("content-length") {
                length = value.trim().parse().unwrap_or(usize::MAX);
            }
        }
    }

    if client_token != token {
        send(
            stream,
            "401 Unauthorized",
            error("Invalid bridge token."),
        );
        return;
    }

    if length > MAX_BODY {
        send(
            stream,
            "413 Payload Too Large",
            error("Request body exceeds 24 KiB."),
        );
        return;
    }

    while bytes.len() - header_end < length {
        match stream.read(&mut chunk) {
            Ok(0) => return,
            Ok(n) => bytes.extend_from_slice(&chunk[..n]),
            Err(_) => return,
        }
    }

    let request: Value = match serde_json::from_slice(
        &bytes[header_end..header_end + length],
    ) {
        Ok(value) => value,

        Err(_) => {
            send(
                stream,
                "400 Bad Request",
                error("Invalid JSON."),
            );
            return;
        }
    };

    let command = request
        .get("command")
        .and_then(Value::as_str)
        .unwrap_or("");

    let result = dispatch(
        &app,
        command,
        &request["args"],
    );

    let status = if result["success"].as_bool() == Some(true) {
        "200 OK"
    } else {
        "400 Bad Request"
    };

    send(stream, status, result);
}

pub fn start(
    app: &AppHandle,
) -> Result<SocketAddrV4, String> {
    let listener = TcpListener::bind(
        SocketAddrV4::new(Ipv4Addr::LOCALHOST, 0),
    )
    .map_err(|e| e.to_string())?;

    listener
        .set_nonblocking(true)
        .map_err(|e| e.to_string())?;

    let address = match listener
        .local_addr()
        .map_err(|e| e.to_string())?
    {
        std::net::SocketAddr::V4(v) => v,
        _ => return Err("Expected IPv4 loopback.".into()),
    };

    let mut random = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut random);

    let token = random
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();

    // Keep the AppHandle separate from the handle() function.
    let app_handle = app.clone();
    let server_token = token.clone();

    thread::spawn(move || {
        loop {
            match listener.accept() {
                Ok((stream, peer)) if peer.ip().is_loopback() => {
                    handle(
                        stream,
                        app_handle.clone(),
                        server_token.clone(),
                    );
                }

                Ok((stream, _)) => {
                    send(
                        stream,
                        "403 Forbidden",
                        error("Loopback clients only."),
                    );
                }

                Err(e)
                    if e.kind()
                        == std::io::ErrorKind::WouldBlock =>
                {
                    thread::sleep(
                        Duration::from_millis(75),
                    );
                }

                Err(_) => break,
            }
        }
    });

    let config = app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?
        .join("cli-bridge.json");

    atomic_write(
        &config,
        &serde_json::to_vec(&json!({
            "host": "127.0.0.1",
            "port": address.port(),
            "token": token
        }))
        .map_err(|e| e.to_string())?,
    )?;

    Ok(address)
}
