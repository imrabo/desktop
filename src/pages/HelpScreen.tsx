import { useState } from "react"

import {
  Bug,
  BookOpen,
  Bot,
  ChevronDown,
  Code2,
  ExternalLink,
  LifeBuoy,
  Mail,
  MessageCircle,
  Monitor,
  Puzzle,
  ShieldCheck,
  Smartphone,
  Globe,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const SUPPORT_EMAIL = "iamprathameshmore07@gmail.com"

const GITHUB_ORG = "https://github.com/imrabo"

const resources = [
  {
    title: "Desktop Application",
    description:
      "Desktop application source code, development setup and releases.",
    icon: Monitor,
    url: "https://github.com/imrabo/desktop",
    category: "Application",
  },
  {
    title: "Mobile Application",
    description:
      "Flutter mobile application source code and development instructions.",
    icon: Smartphone,
    url: "https://github.com/imrabo/app",
    category: "Application",
  },
  {
    title: "Imrabo Website",
    description:
      "Public website, platform information and discoverable directories.",
    icon: Globe,
    url: "https://github.com/imrabo/website",
    category: "Platform",
  },
  {
    title: "Connectors",
    description:
      "Explore connector definitions, integrations and registry manifests.",
    icon: Puzzle,
    url: "https://github.com/imrabo/connectors",
    category: "Ecosystem",
  },
  {
    title: "Sub-agents",
    description: "Explore specialist agents, capabilities and agent manifests.",
    icon: Bot,
    url: "https://github.com/imrabo/sub-agents",
    category: "Ecosystem",
  },
  {
    title: "CLI & Runtime",
    description: "Command-line tooling and the local runtime project.",
    icon: Code2,
    url: "https://github.com/imrabo/cli",
    category: "Developer",
  },
  {
    title: "Browser Extension",
    description: "AI-powered API workbench browser extension.",
    icon: Code2,
    url: "https://github.com/imrabo/browser-extension",
    category: "Developer",
  },
  {
    title: "VS Code Extension",
    description: "Imrabo editor integration and extension source.",
    icon: Code2,
    url: "https://github.com/imrabo/vs-code-extension",
    category: "Developer",
  },
]

const faqs = [
  {
    category: "Getting started",
    questions: [
      {
        question: "What is Imrabo?",
        answer:
          "Imrabo is an AI ecosystem designed to bring memory, intelligence and actions together across applications and devices. The desktop application provides an AI workspace for interacting with configured model providers, conversations, connectors and sub-agents.",
      },
      {
        question: "Where can I download Imrabo Desktop?",
        answer:
          "Visit the Imrabo Desktop GitHub repository and open its Releases section. Download the installer available for your operating system. The repository also contains the source code and development instructions.",
        link: "https://github.com/imrabo/desktop/releases",
        linkLabel: "Desktop releases",
      },
      {
        question: "How do I configure an AI model?",
        answer:
          "Open Settings, navigate to your provider configuration, add the provider endpoint and required credentials, and select an available model. The model must be accessible through the configured provider API.",
      },
    ],
  },
  {
    category: "Models and providers",
    questions: [
      {
        question: "Does Imrabo support local and remote models?",
        answer:
          "The desktop workspace is designed to connect to both local and remote model APIs. Local model services must already be running and expose a compatible API endpoint. Remote models require their provider endpoint and credentials.",
      },
      {
        question: "Does Imrabo Desktop include a local model runner?",
        answer:
          "The desktop application is an interface and orchestration client, not a bundled model inference engine. It connects to external model APIs, including compatible local model services.",
      },
      {
        question: "Why can't I see my available models?",
        answer:
          "Check that the provider is enabled, its API endpoint is correct, the service is running, and any required API key is valid. Also verify network access and whether the provider supports the expected models endpoint.",
      },
      {
        question: "Why am I getting a CORS error with a local provider?",
        answer:
          "Some local model servers do not permit browser-origin requests from the desktop development server. Configure the provider's allowed origins or use an appropriate backend or desktop-native request path. Do not expose unrestricted access to a local model service.",
      },
    ],
  },
  {
    category: "Connectors and sub-agents",
    questions: [
      {
        question: "What are Imrabo Connectors?",
        answer:
          "Connectors extend Imrabo with integrations and tools. The public connector catalog uses versioned manifests and supports MCP, declarative API and built-in execution types.",
        link: "https://github.com/imrabo/connectors",
        linkLabel: "Connector repository",
      },
      {
        question: "What are Sub-agents?",
        answer:
          "Sub-agents are specialist AI configurations designed for specific tasks and capabilities. Imrabo uses declarative manifests to define their instructions, dependencies, permissions and compatibility.",
        link: "https://github.com/imrabo/sub-agents",
        linkLabel: "Sub-agent repository",
      },
      {
        question: "Are connector and sub-agent manifests safe?",
        answer:
          "The public registries define declarative manifests rather than executable scripts. Imrabo documents validation, dependency checks and permission controls. Users should still review requested capabilities and permissions before installation.",
      },
      {
        question: "How can I contribute a connector or sub-agent?",
        answer:
          "Review the relevant repository README and schema, create a manifest, register it in registry.json, validate it and submit a pull request. Follow the repository's publishing and security requirements.",
        link: "https://github.com/imrabo/connectors",
        linkLabel: "Contribution guidelines",
      },
    ],
  },
  {
    category: "Troubleshooting",
    questions: [
      {
        question: "Why is my message not being sent?",
        answer:
          "Verify that a provider and model are selected, the provider is configured, the endpoint is reachable and the model is available. Check the application error message and provider logs.",
      },
      {
        question: "Why is the application not opening?",
        answer:
          "Check that you installed a compatible release for your operating system. If the issue continues, download the latest available release or report the problem with your application version and operating system details.",
        link: "https://github.com/imrabo/desktop/issues",
        linkLabel: "Desktop issues",
      },
      {
        question: "Where should I report a bug?",
        answer:
          "For desktop-specific issues, create a GitHub issue in the desktop repository. Alternatively, use the Report a bug form on this screen to prepare an email with reproduction steps and application diagnostics.",
        link: "https://github.com/imrabo/desktop/issues/new",
        linkLabel: "Create a bug report",
      },
    ],
  },
]

const getAppVersion = () => import.meta.env.VITE_APP_VERSION ?? "Not available"

export function HelpScreen() {
  const [open, setOpen] = useState(false)
  const [subject, setSubject] = useState("")
  const [steps, setSteps] = useState("")
  const [expected, setExpected] = useState("")
  const [actual, setActual] = useState("")
  const [email, setEmail] = useState("")
  const [expandedFaq, setExpandedFaq] = useState<string | null>(
    faqs[0].questions[0].question
  )

  const submit = () => {
    const body = [
      "Imrabo Desktop Bug Report",
      "========================",
      "",
      `Reporter: ${email || "Not provided"}`,
      "",
      "Steps to reproduce:",
      steps,
      "",
      "Expected behavior:",
      expected || "Not provided",
      "",
      "Actual behavior:",
      actual,
      "",
      "Application information:",
      `App version: ${getAppVersion()}`,
      `Platform: ${navigator.userAgent}`,
    ].join("\n")

    const mailto =
      `mailto:${SUPPORT_EMAIL}` +
      `?subject=${encodeURIComponent(subject || "Imrabo Desktop bug report")}` +
      `&body=${encodeURIComponent(body)}`

    window.location.href = mailto
    setOpen(false)
  }

  const openExternal = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer")
  }

  return (
    <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto w-full max-w-5xl space-y-8 px-6 py-6 pb-12">
        <section className="mx-auto w-full max-w-5xl space-y-8 pb-10">
          {/* Page heading */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LifeBuoy className="size-4" />
              Support center
            </div>

            <h2 className="text-2xl font-semibold tracking-tight">
              Help & Support
            </h2>

            <p className="max-w-2xl text-sm text-muted-foreground">
              Find documentation, explore the Imrabo ecosystem, get answers to
              common questions or contact support.
            </p>
          </div>

          {/* Quick support cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="space-y-2">
                <div className="flex size-10 items-center justify-center rounded-xl bg-muted">
                  <BookOpen className="size-5" />
                </div>

                <CardTitle className="text-base">Documentation</CardTitle>

                <CardDescription>
                  Explore project documentation and setup instructions.
                </CardDescription>
              </CardHeader>

              <CardContent>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    openExternal("https://github.com/imrabo/desktop")
                  }
                >
                  Explore documentation
                  <ExternalLink className="ml-2 size-4" />
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="space-y-2">
                <div className="flex size-10 items-center justify-center rounded-xl bg-muted">
                  <Bug className="size-5" />
                </div>

                <CardTitle className="text-base">Report a problem</CardTitle>

                <CardDescription>
                  Help us identify and resolve application issues.
                </CardDescription>
              </CardHeader>

              <CardContent>
                <Button className="w-full" onClick={() => setOpen(true)}>
                  Report a bug
                  <ExternalLink className="ml-2 size-4" />
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="space-y-2">
                <div className="flex size-10 items-center justify-center rounded-xl bg-muted">
                  <Code2 className="size-5" />
                </div>

                <CardTitle className="text-base">GitHub Community</CardTitle>

                <CardDescription>
                  Explore source code, issues and project updates.
                </CardDescription>
              </CardHeader>

              <CardContent>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => openExternal(GITHUB_ORG)}
                >
                  Visit GitHub
                  <ExternalLink className="ml-2 size-4" />
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Documentation and repositories */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Imrabo resources</h3>

                <p className="text-sm text-muted-foreground">
                  Official public repositories across the Imrabo ecosystem.
                </p>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => openExternal(GITHUB_ORG)}
              >
                View organization
                <ExternalLink className="ml-2 size-3.5" />
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {resources.map((resource) => {
                const Icon = resource.icon

                return (
                  <button
                    key={resource.title}
                    type="button"
                    onClick={() => openExternal(resource.url)}
                    className="group flex min-w-0 items-start gap-3 rounded-xl border border-border/70 bg-card p-4 text-left transition-colors hover:bg-muted/50"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <Icon className="size-5 text-muted-foreground" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">
                          {resource.title}
                        </span>

                        <ExternalLink className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                      </div>

                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {resource.description}
                      </p>

                      <span className="inline-block pt-1 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                        {resource.category}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Frequently asked questions */}
          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-lg font-semibold">
                Frequently asked questions
              </h3>

              <p className="text-sm text-muted-foreground">
                Answers to common questions about using Imrabo.
              </p>
            </div>

            <div className="space-y-5">
              {faqs.map((group) => (
                <div key={group.category} className="space-y-2">
                  <h4 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    {group.category}
                  </h4>

                  <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70">
                    {group.questions.map((faq) => {
                      const expanded = expandedFaq === faq.question

                      return (
                        <div key={faq.question}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedFaq(expanded ? null : faq.question)
                            }
                            aria-expanded={expanded}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40"
                          >
                            <span className="text-sm font-medium">
                              {faq.question}
                            </span>

                            <ChevronDown
                              className={`size-4 shrink-0 text-muted-foreground transition-transform ${
                                expanded ? "rotate-180" : ""
                              }`}
                            />
                          </button>

                          {expanded && (
                            <div className="space-y-3 px-4 pb-4">
                              <p className="text-sm leading-relaxed text-muted-foreground">
                                {faq.answer}
                              </p>

                              {faq.link && (
                                <a
                                  href={faq.link}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                                >
                                  {faq.linkLabel}
                                  <ExternalLink className="size-3" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Contact support */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageCircle className="size-5" />
                Still need help?
              </CardTitle>

              <CardDescription>
                Contact the Imrabo support team or submit an issue through
                GitHub.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <Mail className="size-5" />
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-medium">Email support</p>

                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="text-xs break-all text-muted-foreground hover:text-primary"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    openExternal("https://github.com/imrabo/desktop/issues")
                  }
                >
                  <Code2 className="mr-2 size-4" />
                  GitHub issues
                </Button>

                <Button onClick={() => setOpen(true)}>
                  <Bug className="mr-2 size-4" />
                  Contact support
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Security and project information */}
          <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/20 p-4">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-muted-foreground" />

            <div className="space-y-1">
              <p className="text-sm font-medium">Security and privacy</p>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Never include API keys, passwords, access tokens or private
                conversation content in bug reports. Review any diagnostic
                information before sending it.
              </p>
            </div>
          </div>

          {/* Bug report dialog */}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Report a bug</DialogTitle>

                <DialogDescription>
                  Describe the issue and provide the steps needed to reproduce
                  it. Your default email application will open with the report
                  addressed to {SUPPORT_EMAIL}.
                </DialogDescription>
              </DialogHeader>

              <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
                <Input
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="Issue summary"
                />

                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Your email (optional)"
                />

                <Textarea
                  value={steps}
                  onChange={(event) => setSteps(event.target.value)}
                  placeholder="Steps to reproduce"
                  rows={4}
                />

                <Textarea
                  value={expected}
                  onChange={(event) => setExpected(event.target.value)}
                  placeholder="Expected behavior"
                  rows={2}
                />

                <Textarea
                  value={actual}
                  onChange={(event) => setActual(event.target.value)}
                  placeholder="Actual behavior"
                  rows={3}
                />

                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="mb-2 text-xs font-medium">
                    Automatically included
                  </p>

                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p>Application version: {getAppVersion()}</p>
                    <p>Platform: Current application environment</p>
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button
                  onClick={submit}
                  disabled={!steps.trim() || !actual.trim()}
                >
                  <Mail className="mr-2 size-4" />
                  Continue to email
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </section>
      </div>
    </main>
  )
}
