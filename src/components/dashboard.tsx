"use client";

import type React from "react";
import {
  AlertCircle,
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Clock3,
  GitBranch,
  GitPullRequest,
  LayoutDashboard,
  ListChecks,
  Play,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  Smartphone,
  TerminalSquare,
  XCircle
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { AppConfig, AppState, CrashIssue, IssueStatus } from "@/lib/types";

const columns: { id: IssueStatus; title: string; icon: React.ReactNode }[] = [
  { id: "incoming", title: "Incoming", icon: <CircleDashed size={16} /> },
  { id: "in_progress", title: "In Progress", icon: <RefreshCw size={16} /> },
  { id: "rejected", title: "Rejected", icon: <XCircle size={16} /> },
  { id: "success", title: "Success", icon: <CheckCircle2 size={16} /> }
];

export default function Dashboard() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeAppId, setActiveAppId] = useState<string>("all");
  const [busyIssueId, setBusyIssueId] = useState<string | null>(null);
  const [showAddApp, setShowAddApp] = useState(false);

  async function refresh() {
    const response = await fetch("/api/state", { cache: "no-store" });
    setState(await response.json());
  }

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => window.clearInterval(timer);
  }, []);

  const issues = useMemo(() => {
    if (!state) return [];
    return activeAppId === "all" ? state.issues : state.issues.filter((issue) => issue.appId === activeAppId);
  }, [activeAppId, state]);

  const selectedIssue = useMemo(() => issues.find((issue) => issue.selected) ?? issues[0], [issues]);
  const selectedApp = state?.apps.find((app) => app.id === selectedIssue?.appId) ?? state?.apps[0];

  async function patchSettings(patch: Partial<AppState["settings"]>) {
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    setState(await response.json());
  }

  async function selectIssue(issueId: string) {
    const response = await fetch(`/api/issues/${issueId}`, { method: "PATCH" });
    setState(await response.json());
  }

  async function issueAction(issueId: string, action: "start" | "reject" | "retry") {
    setBusyIssueId(issueId);
    const response = await fetch(`/api/issues/${issueId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action })
    });
    setState(await response.json());
    setBusyIssueId(null);
  }

  if (!state) {
    return (
      <main className="loading">
        <Bot size={34} />
        <p>Starting local control plane...</p>
      </main>
    );
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandMark">
            <Bot size={23} />
          </div>
          <div>
            <strong>Error to PR</strong>
            <span>Local automation</span>
          </div>
        </div>

        <div className="sideSection">
          <div className="sideTitle">
            Applications
            <button className="miniButton" onClick={() => setShowAddApp((value) => !value)}>
              <Plus size={14} /> Add App
            </button>
          </div>
          <button className={`appRow ${activeAppId === "all" ? "active" : ""}`} onClick={() => setActiveAppId("all")}>
            <LayoutDashboard size={17} /> All Apps <ChevronDown size={14} />
          </button>
          {state.apps.map((app) => (
            <button key={app.id} className={`appRow ${activeAppId === app.id ? "active" : ""}`} onClick={() => setActiveAppId(app.id)}>
              <span className={`appIcon ${app.provider}`}>{app.icon.slice(0, 1).toUpperCase()}</span>
              {app.name}
              <span className={app.enabled ? "dot on" : "dot"} />
            </button>
          ))}
        </div>

        {showAddApp ? <AddAppForm onCreated={(next) => { setState(next); setShowAddApp(false); }} /> : null}

        <nav className="sideSection menu">
          <a className="active"><LayoutDashboard size={16} /> Dashboard</a>
          <a><ListChecks size={16} /> Issues</a>
          <a><GitPullRequest size={16} /> PRs</a>
          <a><TerminalSquare size={16} /> Agents</a>
          <a><Settings size={16} /> Settings</a>
        </nav>

        <div className="version">v0.1.0</div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <ControlCard title="Schedule Window" icon={<CalendarDays size={15} />}>
            <div className="scheduleRow">
              <select value={state.settings.enabled ? "on" : "off"} onChange={(event) => patchSettings({ enabled: event.target.value === "on" })}>
                <option value="on">Enabled</option>
                <option value="off">Paused</option>
              </select>
              <input type="time" value={state.settings.startTime} onChange={(event) => patchSettings({ startTime: event.target.value })} />
              <span className="dash">-</span>
              <input type="time" value={state.settings.endTime} onChange={(event) => patchSettings({ endTime: event.target.value })} />
            </div>
            <small>{state.settings.timezone} / dry run {state.settings.dryRun ? "on" : "off"}</small>
          </ControlCard>

          <ControlCard title="AI Provider" icon={<Bot size={15} />}>
            <select
              value={selectedApp?.provider ?? "codex"}
              onChange={() => undefined}
              title="Provider is configured per app in this version"
            >
              <option>Codex or Claude per app</option>
            </select>
            <small>{selectedApp?.name}: {selectedApp?.provider}</small>
          </ControlCard>

          <ControlCard title="Local Runner" icon={<TerminalSquare size={15} />}>
            <div className={`runner ${state.runner.state}`}>
              <span className="dot on" /> {state.runner.state}
            </div>
            <small>{state.runner.message}</small>
          </ControlCard>

          <ControlCard title="Connections" icon={<ShieldAlert size={15} />}>
            <div className="connection"><GitBranch size={16} /> GitHub <span>via gh</span></div>
            <div className="connection"><AlertCircle size={16} /> Firebase <span>{selectedApp?.crashSource}</span></div>
          </ControlCard>
        </header>

        <section className="board">
          {columns.map((column) => {
            const columnIssues = issues.filter((issue) => issue.status === column.id);
            return (
              <div className="column" key={column.id}>
                <div className="columnHead">
                  <span>{column.icon} {column.title}</span>
                  <strong>{columnIssues.length}</strong>
                </div>
                <div className="cards">
                  {columnIssues.map((issue) => (
                    <IssueCard
                      key={issue.id}
                      issue={issue}
                      selected={issue.id === selectedIssue?.id}
                      busy={busyIssueId === issue.id}
                      onSelect={() => selectIssue(issue.id)}
                      onStart={() => issueAction(issue.id, "start")}
                      onReject={() => issueAction(issue.id, "reject")}
                      onRetry={() => issueAction(issue.id, "retry")}
                    />
                  ))}
                  {columnIssues.length === 0 ? <div className="empty">No issues here</div> : null}
                </div>
              </div>
            );
          })}
        </section>
      </section>

      <Inspector issue={selectedIssue} app={selectedApp} />
    </main>
  );
}

function ControlCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="controlCard">
      <h2>{title} {icon}</h2>
      {children}
    </div>
  );
}

function IssueCard({
  issue,
  selected,
  busy,
  onSelect,
  onStart,
  onReject,
  onRetry
}: {
  issue: CrashIssue;
  selected: boolean;
  busy: boolean;
  onSelect: () => void;
  onStart: () => void;
  onReject: () => void;
  onRetry: () => void;
}) {
  return (
    <article className={`issueCard ${selected ? "selected" : ""}`} onClick={onSelect}>
      <div className="issueTitle">
        <strong>{issue.title}</strong>
        <span className={`severity ${issue.severity}`}>{issue.severity}</span>
      </div>
      <p>{issue.subtitle}</p>
      <div className="metaGrid">
        <span><Smartphone size={14} /> {issue.platform}</span>
        <span><GitBranch size={14} /> {issue.repo}</span>
        <span><GitPullRequest size={14} /> {issue.fixBranch ?? issue.baseBranch}</span>
        <span><Clock3 size={14} /> {relative(issue.lastSeen)}</span>
      </div>
      {issue.status === "in_progress" ? (
        <div className="progress"><span style={{ width: `${issue.progress}%` }} /></div>
      ) : null}
      <div className="cardFooter">
        <span>{compact(issue.eventCount)} events</span>
        <div>
          {issue.status === "incoming" ? <button disabled={busy} onClick={(event) => { event.stopPropagation(); onStart(); }}><Play size={13} /> Start</button> : null}
          {issue.status === "rejected" ? <button disabled={busy} onClick={(event) => { event.stopPropagation(); onRetry(); }}>Retry</button> : null}
          {issue.status === "success" && issue.prUrl ? <a href={issue.prUrl} target="_blank">View PR</a> : null}
          {issue.status !== "success" && issue.status !== "rejected" ? <button className="ghost" disabled={busy} onClick={(event) => { event.stopPropagation(); onReject(); }}>Reject</button> : null}
        </div>
      </div>
    </article>
  );
}

function Inspector({ issue, app }: { issue?: CrashIssue; app?: AppConfig }) {
  if (!issue) {
    return <aside className="inspector"><div className="empty">Select an issue</div></aside>;
  }

  return (
    <aside className="inspector">
      <div className="inspectorHead">
        <button>×</button>
        <h1>{issue.title}</h1>
        <span className={`severity ${issue.severity}`}>{issue.severity}</span>
      </div>
      <div className="inspectorMeta">
        <span><Smartphone size={15} /> {issue.platform}</span>
        <span>{compact(issue.eventCount)} events</span>
        <span>{relative(issue.lastSeen)}</span>
      </div>

      <section className="detailBlock">
        <h3>Repository</h3>
        <div className="kv"><span>App</span><strong>{app?.name}</strong></div>
        <div className="kv"><span>Repo</span><strong>{issue.repo}</strong></div>
        <div className="kv"><span>Branch</span><strong>{issue.fixBranch ?? issue.baseBranch}</strong></div>
        <div className="kv"><span>Provider</span><strong>{issue.provider}</strong></div>
      </section>

      <section className="detailBlock">
        <h3>Planned Agent Steps</h3>
        <ol className="steps">
          {issue.plannedSteps.map((step, index) => (
            <li key={step.label} className={step.status}>
              <span>{index + 1}</span>
              {step.label}
            </li>
          ))}
        </ol>
      </section>

      <section className="detailBlock">
        <h3>PR Status</h3>
        <div className="kv"><span>Branch</span><strong>{issue.fixBranch ?? "-"}</strong></div>
        <div className="kv"><span>Commit</span><strong>{issue.commitSha ?? "-"}</strong></div>
        <div className="kv"><span>PR</span><strong>{issue.prUrl ? "Open" : "-"}</strong></div>
        <div className="kv"><span>Status</span><strong>{issue.status.replace("_", " ")}</strong></div>
      </section>

      <section className="detailBlock">
        <h3>Stack Trace</h3>
        <pre>{issue.stackTrace}</pre>
      </section>

      <section className="detailBlock">
        <h3>Logs</h3>
        <pre className="logs">{issue.logs.slice(-10).join("\n")}</pre>
      </section>
    </aside>
  );
}

function AddAppForm({ onCreated }: { onCreated: (state: AppState) => void }) {
  const [provider, setProvider] = useState<"codex" | "claude">("codex");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/apps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        icon: form.get("icon") || "app",
        enabled: true,
        crashSource: form.get("crashSource"),
        firebaseProjectId: form.get("firebaseProjectId"),
        firebaseAppId: form.get("firebaseAppId"),
        bigQueryTable: form.get("bigQueryTable") || undefined,
        repoPath: form.get("repoPath"),
        repoOwner: form.get("repoOwner"),
        repoName: form.get("repoName"),
        baseBranch: form.get("baseBranch") || "main",
        provider,
        testCommand: form.get("testCommand") || undefined
      })
    });
    onCreated(await response.json());
  }

  return (
    <form className="addApp" onSubmit={submit}>
      <input name="name" placeholder="App name" required />
      <input name="repoPath" placeholder="/absolute/repo/path" required />
      <div className="split">
        <input name="repoOwner" placeholder="owner" required />
        <input name="repoName" placeholder="repo" required />
      </div>
      <div className="split">
        <input name="baseBranch" placeholder="main" />
        <select name="crashSource" defaultValue="fixture">
          <option value="fixture">fixture</option>
          <option value="bigquery">bigquery</option>
          <option value="rest">rest</option>
        </select>
      </div>
      <input name="firebaseProjectId" placeholder="Firebase project ID" />
      <input name="firebaseAppId" placeholder="Firebase app ID" />
      <input name="bigQueryTable" placeholder="BigQuery table" />
      <input name="testCommand" placeholder="npm test / ./gradlew test" />
      <input name="icon" placeholder="icon label" />
      <div className="providerSwitch">
        <button type="button" className={provider === "codex" ? "active" : ""} onClick={() => setProvider("codex")}>Codex</button>
        <button type="button" className={provider === "claude" ? "active" : ""} onClick={() => setProvider("claude")}>Claude</button>
      </div>
      <button className="primary">Create app</button>
    </form>
  );
}

function compact(value: number) {
  return Intl.NumberFormat("en", { notation: "compact" }).format(value);
}

function relative(input: string) {
  const delta = Date.now() - new Date(input).getTime();
  const minutes = Math.max(1, Math.round(delta / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
