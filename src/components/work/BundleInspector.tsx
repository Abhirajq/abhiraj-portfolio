"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { evaluationBundle as bundle } from "@/content/evaluation-bundle";

const tabs = ["Task", "Trajectory", "Verifier", "Rubric"] as const;
type Tab = typeof tabs[number];

function BundleContent({ tab }: { tab: Tab }) {
  switch (tab) {
    case "Task":
      return <>
        <p>{bundle.task}</p>
        <dl className="bundle-values">
          <div><dt>Input · no final newline</dt><dd><pre>{bundle.input}</pre></dd></div>
          <div><dt>Observed output</dt><dd><code>{bundle.observed}</code></dd></div>
          <div><dt>Expected output</dt><dd><code>{bundle.expected}</code></dd></div>
        </dl>
      </>;
    case "Trajectory":
      return <ol className="bundle-steps">{bundle.trajectory.map((step, i) => (
        <li key={step.action}><details>
          <summary>{i + 1}. {step.action}</summary>
          <p>{step.evidence}</p>
          {step.code && <pre>{step.code}</pre>}
        </details></li>
      ))}</ol>;
    case "Verifier":
      return <table className="bundle-checks">
        <caption>Both input files should return amber and cedar.</caption>
        <thead><tr><th scope="col">Check</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
        <tbody>{bundle.checks.map(check => <tr key={check.name}>
          <th scope="row">{check.name}</th><td>{check.before}</td><td>{check.after}</td>
        </tr>)}</tbody>
      </table>;
    case "Rubric":
      return <dl>{bundle.rubric.map(item => <div className="bundle-criterion" key={item.criterion}>
        <dt>{item.criterion}</dt><dd>{item.evidence}</dd>
      </div>)}</dl>;
  }
}

export function BundleInspector() {
  const id = useId();
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % tabs.length; break;
      case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setActive(next);
    buttons.current[next]?.focus();
  }

  return <details className="bundle-inspector">
    <summary>Inspect bundle</summary>
    <div className="bundle-body">
      <p className="label-mono text-signal">Illustrative evaluation bundle</p>
      <h2>{bundle.title}</h2>
      <div className="bundle-interactive">
        <div role="tablist" aria-label="Bundle contents" className="bundle-tabs">
          {tabs.map((tab, i) => <button type="button" role="tab" key={tab}
            id={`${id}-tab-${i}`} aria-controls={`${id}-panel-${i}`} aria-selected={active === i}
            tabIndex={i === active ? 0 : -1} ref={el => { buttons.current[i] = el; }}
            onClick={() => setActive(i)} onKeyDown={e => navigate(e, i)}>{tab}</button>)}
        </div>
        {tabs.map((tab, i) => <div key={tab} role="tabpanel" hidden={i !== active} tabIndex={0}
          id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} className="bundle-panel">
          <BundleContent tab={tab} />
        </div>)}
      </div>
      <noscript>{tabs.map(tab => <section className="bundle-panel" key={tab}>
        <h3>{tab}</h3><BundleContent tab={tab} />
      </section>)}</noscript>
    </div>
  </details>;
}
