import { Bug, ExternalLink, LifeBuoy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
const recipient = "iamprathameshmore07@gmail.com";
export function HelpSettings() {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [actual, setActual] = useState("");
  const [email, setEmail] = useState("");
  const submit = () => {
    const body = ["Imrabo Desktop bug report", "", `Reporter: ${email || "Not provided"}`, "", "Steps to reproduce:", steps, "", "Expected behavior:", expected, "", "Actual behavior:", actual, "", `App version: ${import.meta.env.VITE_APP_VERSION ?? "Not available"}`, `Platform: ${navigator.userAgent}`].join("\n");
    window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject || "Imrabo Desktop bug report")}&body=${encodeURIComponent(body)}`;
    setOpen(false);
  };
  return <section className="space-y-4"><Card><CardHeader><CardTitle className="flex items-center gap-2"><LifeBuoy className="size-5" />Help</CardTitle><CardDescription>Support resources and feedback for Imrabo Desktop.</CardDescription></CardHeader><CardContent className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => window.open("https://github.com/imrabo/desktop", "_blank", "noopener,noreferrer")}><ExternalLink className="size-4" />Desktop repository</Button><Button onClick={() => setOpen(true)}><Bug className="size-4" />Report a bug</Button></CardContent></Card>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Report a bug</DialogTitle><DialogDescription>Describe the issue and steps to reproduce. Your default email app will open with the report addressed to {recipient}.</DialogDescription></DialogHeader><div className="space-y-3"><Input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Issue summary" /><Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Your email (optional)" /><Textarea value={steps} onChange={(event) => setSteps(event.target.value)} placeholder="Steps to reproduce" rows={4} /><Textarea value={expected} onChange={(event) => setExpected(event.target.value)} placeholder="Expected behavior" rows={2} /><Textarea value={actual} onChange={(event) => setActual(event.target.value)} placeholder="Actual behavior" rows={2} /></div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit} disabled={!steps.trim() || !actual.trim()}>Continue to email</Button></DialogFooter></DialogContent></Dialog>
  </section>;
}
