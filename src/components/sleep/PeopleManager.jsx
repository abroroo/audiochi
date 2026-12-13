"use client";
/**
 * Settings › People in the room (D51): who else sleeps there, by name, with an optional
 * relation. Clip labels name them; the scoreboard and wrapped count them.
 */
import { useState } from "react";
import usePeopleManager from "../../hooks/sleep/usePeopleManager";
import { Status } from "./SettingsClips";
import PersonForm from "./PersonForm";

export default function PeopleManager() {
  const m = usePeopleManager();
  const [editing, setEditing] = useState(null); // person id, or "new"
  const save = (fn) => async (p) => {
    if (await fn(p)) setEditing(null);
  };
  return (
    <section aria-labelledby="people-h" className="flex flex-col gap-3">
      <h2 id="people-h" className="panel-label">
        People in the room
      </h2>
      <p className="-mt-1 text-xs text-white/55">
        Anyone else who sleeps there: a partner, roommate, sibling. Label clips with their name to
        see who snored. Ask them first.
      </p>
      {!m.people ? (
        <div className="skeleton h-20" aria-label="Loading people" />
      ) : m.people.length === 0 ? (
        <p className="text-sm text-white/65">Just you so far.</p>
      ) : (
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {m.people.map((p) =>
            editing === p.id ? (
              <li key={p.id} className="py-2">
                <PersonForm
                  initial={p}
                  onSave={save((x) => m.update(p.id, x))}
                  onCancel={() => setEditing(null)}
                />
              </li>
            ) : (
              <PersonRow key={p.id} p={p} m={m} onEdit={() => setEditing(p.id)} />
            ),
          )}
        </ul>
      )}
      {editing === "new" ? (
        <PersonForm saveText="Add" onSave={save(m.add)} onCancel={() => setEditing(null)} />
      ) : (
        m.people &&
        m.people.length < 6 && (
          <button type="button" className="btn self-start px-4" onClick={() => setEditing("new")}>
            + Add someone
          </button>
        )
      )}
      <Status st={m.status} />
    </section>
  );
}

function PersonRow({ p, m, onEdit }) {
  const asking = m.removing?.id === p.id;
  return (
    <li className="flex flex-col gap-2 py-2">
      <div className="flex min-h-[44px] items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm">
          {p.name}
          {p.relationText && <span className="ml-2 text-xs text-white/50">{p.relationText}</span>}
        </span>
        <button type="button" className="btn btn--small" onClick={onEdit}>
          Edit
        </button>
        <button type="button" className="btn btn--small" onClick={() => m.askRemove(p.id)}>
          Remove
        </button>
      </div>
      {asking && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-white/75">
          <span className="flex-1">{m.removing.question}</span>
          <button
            type="button"
            className="btn btn--small btn--danger"
            onClick={() => m.remove(p.id)}
          >
            Remove
          </button>
          <button type="button" className="btn btn--small" onClick={m.cancelRemove}>
            Keep
          </button>
        </div>
      )}
    </li>
  );
}
