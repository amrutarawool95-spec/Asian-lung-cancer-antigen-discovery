"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Dna,
  FlaskConical,
  Microscope,
  Database,
  FileText,
  Download,
  Plus,
  Trash2,
  ShieldCheck,
  Search,
  ExternalLink,
  Info,
  Menu,
  X,
  ArrowUpRight,
  HeartPulse
} from "lucide-react";

const initialCandidate = {
  peptide: "",
  hla: "",
  affinity: "",
  tumorExpression: "",
  normalExpression: "",
  mutationConfirmed: false,
  recurrence: "",
  source: ""
};

const initialTarget = {
  gene: "",
  tumorExpression: "",
  normalExpression: "",
  surfaceEvidence: "",
  source: ""
};

function number(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

// Transparent research-prioritisation heuristic.
// This is NOT a validated biological prediction model.
function neoScore(item) {
  const affinity = Number(item.affinity);

  const bindingScore = Math.max(
    0,
    100 - Math.min(100, (affinity / 500) * 100)
  );

  return (
    bindingScore * 0.35 +
    number(item.tumorExpression) * 0.25 +
    (100 - number(item.normalExpression)) * 0.20 +
    (item.mutationConfirmed ? 100 : 0) * 0.10 +
    number(item.recurrence) * 0.10
  );
}

function carScore(item) {
  return (
    number(item.tumorExpression) * 0.45 +
    number(item.surfaceEvidence) * 0.25 +
    (100 - number(item.normalExpression)) * 0.30
  );
}

function exportCSV(rows, type) {
  const columns =
    type === "neo"
      ? [
          "Peptide",
          "HLA",
          "Affinity_nM",
          "Tumor_Expression",
          "Normal_Expression",
          "Mutation_Confirmed",
          "Recurrence",
          "Priority_Score",
          "Evidence_Source"
        ]
      : [
          "Gene",
          "Tumor_Expression",
          "Normal_Expression",
          "Surface_Evidence",
          "Priority_Score",
          "Evidence_Source"
        ];

  const values = rows.map((item) =>
    type === "neo"
      ? [
          item.peptide,
          item.hla,
          item.affinity,
          item.tumorExpression,
          item.normalExpression,
          item.mutationConfirmed,
          item.recurrence,
          neoScore(item).toFixed(2),
          item.source
        ]
      : [
          item.gene,
          item.tumorExpression,
          item.normalExpression,
          item.surfaceEvidence,
          carScore(item).toFixed(2),
          item.source
        ]
  );

  const escapeCSV = (value) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const csv = [columns, ...values]
    .map((row) => row.map(escapeCSV).join(","))
    .join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${type}_research_results.csv`;
  link.click();

  URL.revokeObjectURL(url);
}

function Metric({ label, value, detail, icon: Icon }) {
  return (
    <div className="metric">
      <div className="metric-top">
        <span>{label}</span>
        <Icon size={19} />
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function ScoreBar({ score }) {
  return (
    <div className="score-wrap">
      <div className="score-track">
        <div
          className="score-fill"
          style={{ width: `${score}%` }}
        />
      </div>
      <strong>{score.toFixed(1)}</strong>
    </div>
  );
}

export default function Home() {
  const [tab, setTab] = useState("overview");
  const [neo, setNeo] = useState([]);
  const [targets, setTargets] = useState([]);
  const [candidate, setCandidate] = useState(initialCandidate);
  const [target, setTarget] = useState(initialTarget);
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");

  // Restore saved research entries on this browser.
  useEffect(() => {
    try {
      const savedNeo = localStorage.getItem("lung-neo-candidates");
      const savedTargets = localStorage.getItem("lung-car-targets");

      if (savedNeo) setNeo(JSON.parse(savedNeo));
      if (savedTargets) setTargets(JSON.parse(savedTargets));
    } catch {
      console.error("Could not restore saved research data.");
    }

    setReady(true);
  }, []);

  // Save entries locally.
  useEffect(() => {
    if (!ready) return;

    localStorage.setItem(
      "lung-neo-candidates",
      JSON.stringify(neo)
    );

    localStorage.setItem(
      "lung-car-targets",
      JSON.stringify(targets)
    );
  }, [neo, targets, ready]);

  const rankedNeo = useMemo(
    () =>
      [...neo].sort(
        (a, b) => neoScore(b) - neoScore(a)
      ),
    [neo]
  );

  const rankedTargets = useMemo(
    () =>
      [...targets].sort(
        (a, b) => carScore(b) - carScore(a)
      ),
    [targets]
  );

  const filteredNeo = rankedNeo.filter((item) =>
    `${item.peptide} ${item.hla}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const showMessage = (text) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 3500);
  };

  function addCandidate(event) {
    event.preventDefault();

    if (
      !/^[ACDEFGHIKLMNPQRSTVWY]{8,15}$/i.test(
        candidate.peptide.trim()
      )
    ) {
      showMessage(
        "Enter a valid 8–15 amino-acid peptide sequence."
      );
      return;
    }

    if (!candidate.hla.trim() || !candidate.source.trim()) {
      showMessage("HLA allele and evidence source are required.");
      return;
    }

    if (
      candidate.affinity === "" ||
      Number(candidate.affinity) <= 0 ||
      candidate.tumorExpression === "" ||
      candidate.normalExpression === "" ||
      candidate.recurrence === ""
    ) {
      showMessage("Complete all numeric evidence fields.");
      return;
    }

    const record = {
      ...candidate,
      id: Date.now(),
      peptide: candidate.peptide.trim().toUpperCase(),
      affinity: Number(candidate.affinity),
      tumorExpression: number(candidate.tumorExpression),
      normalExpression: number(candidate.normalExpression),
      recurrence: number(candidate.recurrence)
    };

    setNeo((previous) => [...previous, record]);
    setCandidate(initialCandidate);
    showMessage("Neoantigen evidence record added.");
    setTab("neoantigens");
  }

  function addTarget(event) {
    event.preventDefault();

    if (!/^[A-Z0-9-]{2,20}$/i.test(target.gene.trim())) {
      showMessage("Enter a valid gene symbol or identifier.");
      return;
    }

    if (
      target.source.trim() === "" ||
      target.tumorExpression === "" ||
      target.normalExpression === "" ||
      target.surfaceEvidence === ""
    ) {
      showMessage("Complete all target evidence fields.");
      return;
    }

    const record = {
      ...target,
      id: Date.now(),
      gene: target.gene.trim().toUpperCase(),
      tumorExpression: number(target.tumorExpression),
      normalExpression: number(target.normalExpression),
      surfaceEvidence: number(target.surfaceEvidence)
    };

    setTargets((previous) => [...previous, record]);
    setTarget(initialTarget);
    showMessage("Surface antigen evidence record added.");
    setTab("car");
  }

  function removeNeo(id) {
    setNeo((previous) =>
      previous.filter((item) => item.id !== id)
    );
  }

  function removeTarget(id) {
    setTargets((previous) =>
      previous.filter((item) => item.id !== id)
    );
  }

  const navItems = [
    { id: "overview", label: "Overview", icon: Activity },
    { id: "neoantigens", label: "Neoantigen Explorer", icon: Dna },
    { id: "car", label: "CAR-NK Explorer", icon: FlaskConical },
    { id: "methodology", label: "Methodology", icon: Microscope }
  ];

  const activeLabel =
    navItems.find((item) => item.id === tab)?.label || "Overview";

  return (
    <main className="app-shell">

      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <Dna size={24} />
          </div>
          <div>
            <strong>LungAntigen</strong>
            <small>RESEARCH PLATFORM</small>
          </div>
          <button
            className="close-menu"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="nav-label">WORKSPACE</div>

        {navItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              className={`nav-item ${tab === item.id ? "active" : ""}`}
              onClick={() => {
                setTab(item.id);
                setMenuOpen(false);
                setSearch("");
              }}
            >
              <Icon size={19} />
              <span>{item.label}</span>
              {tab === item.id && <ArrowUpRight size={15} />}
            </button>
          );
        })}

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <ShieldCheck size={19} />
            <strong>Research only</strong>
            <p>
              Computational evidence explorer.
              Not a clinical diagnostic or treatment tool.
            </p>
          </div>
          <small>VERSION 1.0.0</small>
        </div>
      </aside>

      {menuOpen && (
        <button
          className="mobile-overlay"
          onClick={() => setMenuOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <section className="main-area">

        <header className="topbar">
          <button
            className="menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>

          <div className="breadcrumb">
            Research / <strong>{activeLabel}</strong>
          </div>

          <div className="top-status">
            <span className="status-dot" />
            Research workspace
          </div>
        </header>

        <div className="content">

          <div className="hero">
            <div>
              <div className="eyebrow">
                <span className="status-dot" />
                COMPUTATIONAL ONCOLOGY RESEARCH
              </div>

              <h1>
                Lung Cancer Antigen
                <span> Discovery Platform</span>
              </h1>

              <p>
                Explore tumour antigen evidence, HLA-binding
                measurements and potential CAR-NK surface targets
                through a transparent research workflow.
              </p>

              <div className="hero-tags">
                <span>EGFR-mutant LUAD focus</span>
                <span>Neoantigen research</span>
                <span>CAR-NK design</span>
              </div>
            </div>

            <div className="hero-art">
              <Dna size={100} strokeWidth={1} />
              <div className="art-circle" />
            </div>
          </div>

          {tab === "overview" && (
            <>
              <div className="section-heading">
                <div>
                  <h2>Research overview</h2>
                  <p>Your saved evidence and candidate records.</p>
                </div>
              </div>

              <div className="metrics-grid">
                <Metric
                  label="Neoantigen records"
                  value={neo.length}
                  detail="Manually curated entries"
                  icon={Dna}
                />
                <Metric
                  label="CAR target records"
                  value={targets.length}
                  detail="Surface antigen entries"
                  icon={FlaskConical}
                />
                <Metric
                  label="Research modules"
                  value="04"
                  detail="Interactive modules"
                  icon={Database}
                />
                <Metric
                  label="Evidence status"
                  value="Open"
                  detail="Awaiting data curation"
                  icon={ShieldCheck}
                />
              </div>

              <div className="two-column">
                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Neoantigen research</h3>
                      <p>HLA and tumour mutation evidence</p>
                    </div>
                    <Dna size={21} />
                  </div>

                  <div className="empty-state">
                    <Dna size={32} />
                    <strong>
                      {neo.length
                        ? `${neo.length} candidate records`
                        : "No candidate records yet"}
                    </strong>
                    <p>
                      Add evidence to start prioritising
                      candidate peptides.
                    </p>
                    <button
                      className="primary-button"
                      onClick={() => setTab("neoantigens")}
                    >
                      Open explorer <ArrowUpRight size={16} />
                    </button>
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>CAR-NK research</h3>
                      <p>Potential surface antigen evidence</p>
                    </div>
                    <HeartPulse size={21} />
                  </div>

                  <div className="empty-state">
                    <FlaskConical size={32} />
                    <strong>
                      {targets.length
                        ? `${targets.length} target records`
                        : "No target records yet"}
                    </strong>
                    <p>
                      Explore expression and surface-localisation
                      evidence independently.
                    </p>
                    <button
                      className="primary-button"
                      onClick={() => setTab("car")}
                    >
                      Open explorer <ArrowUpRight size={16} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="panel research-note">
                <Info size={21} />
                <div>
                  <strong>Research objective</strong>
                  <p>
                    Distinguish mutation-derived, HLA-restricted
                    neoantigen candidates from cell-surface
                    antigens potentially relevant to CAR-NK
                    recognition. These are separate research
                    tracks with different biological requirements.
                  </p>
                </div>
              </div>
            </>
          )}

          {tab === "neoantigens" && (
            <>
              <div className="section-heading">
                <div>
                  <h2>Neoantigen explorer</h2>
                  <p>
                    Record and prioritise peptide-HLA evidence.
                  </p>
                </div>
                <button
                  className="secondary-button"
                  onClick={() => exportCSV(rankedNeo, "neo")}
                  disabled={!neo.length}
                >
                  <Download size={16} /> Export CSV
                </button>
              </div>

              <div className="panel">
                <div className="panel-title">
                  <div>
                    <h3>Add candidate evidence</h3>
                    <p>
                      Enter measurements from a documented
                      research source or prediction tool.
                    </p>
                  </div>
                  <Plus size={20} />
                </div>

                <form onSubmit={addCandidate} className="research-form">
                  <label>
                    Peptide sequence
                    <input
                      value={candidate.peptide}
                      onChange={(e) =>
                        setCandidate({
                          ...candidate,
                          peptide: e.target.value
                        })
                      }
                      placeholder="8–15 amino-acid sequence"
                    />
                  </label>

                  <label>
                    HLA allele
                    <input
                      value={candidate.hla}
                      onChange={(e) =>
                        setCandidate({
                          ...candidate,
                          hla: e.target.value
                        })
                      }
                      placeholder="e.g. HLA-A*02:01"
                    />
                  </label>

                  <label>
                    Predicted binding affinity (nM)
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={candidate.affinity}
                      onChange={(e) =>
                        setCandidate({
                          ...candidate,
                          affinity: e.target.value
                        })
                      }
                      placeholder="Enter measured or predicted nM"
                    />
                  </label>

                  <label>
                    Tumour expression (0–100)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={candidate.tumorExpression}
                      onChange={(e) =>
                        setCandidate({
                          ...candidate,
                          tumorExpression: e.target.value
                        })
                      }
                      placeholder="Evidence score"
                    />
                  </label>

                  <label>
                    Normal tissue expression (0–100)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={candidate.normalExpression}
                      onChange={(e) =>
                        setCandidate({
                          ...candidate,
                          normalExpression: e.target.value
                        })
                      }
                      placeholder="Evidence score"
                    />
                  </label>

                  <label>
                    Recurrence evidence (0–100)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={candidate.recurrence}
                      onChange={(e) =>
                        setCandidate({
                          ...candidate,
                          recurrence: e.target.value
                        })
                      }
                      placeholder="Across relevant samples"
                    />
                  </label>

                  <label className="full-field checkbox-label">
                    <input
                      type="checkbox"
                      checked={candidate.mutationConfirmed}
                      onChange={(e) =>
                        setCandidate({
                          ...candidate,
                          mutationConfirmed: e.target.checked
                        })
                      }
                    />
                    Mutation evidence has been confirmed
                  </label>

                  <lab
