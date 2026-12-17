/** Photos, estimates and letters on a claim. Drop them on the screen, or press u. */
import { useEffect, useRef, useState } from "react";
import { api, changed, fileUrl, upload, useOnce } from "../../api";
import { useName, useOffice } from "../../context";
import { useKeys } from "../../keys";
import { Icon, Modal, plural, toast } from "../../ui";
import { fmtDay } from "../../../../shared/format";
import type { ClaimFull } from "../../../../shared/types";

type Attached = ClaimFull["files"][number];
const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function Files({ data }: { data: ClaimFull }) {
  const { user, today } = useOffice();
  const name = useName();
  const picker = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState<Attached | null>(null);
  const [over, setOver] = useState(false);
  const once = useOnce();
  const may = user.role === "INTAKE" || data.can.work;
  const claimId = data.claim.id;

  const add = (list: FileList | File[]) =>
    once(async () => {
      let done = 0;
      for (const file of [...list]) {
        try {
          await upload(claimId, file);
          done++;
        } catch (e) {
          toast(`${file.name}: ${(e as Error).message}`, true);
        }
      }
      if (done) toast(`${plural(done, "file")} attached.`);
      changed();
    });

  // anywhere on the claim is a place to drop a photo
  useEffect(() => {
    if (!may) return;
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const dragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setOver(true);
    };
    const leave = (e: DragEvent) => e.relatedTarget === null && setOver(false);
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setOver(false);
      void add(e.dataTransfer!.files);
    };
    window.addEventListener("dragover", dragOver);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", dragOver);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, [may, claimId]);

  useKeys((_, key) => {
    if (key === "u" && may) return picker.current?.click(), true;
    return false;
  }, 2);

  const open = async (f: Attached) => {
    if (f.type.startsWith("image/")) return setViewing(f);
    try {
      window.open(await fileUrl(f.id), "_blank");
    } catch (e) {
      toast((e as Error).message, true);
    }
  };
  const remove = async (f: Attached) => {
    try {
      await api("DELETE", `/api/files/${f.id}`);
      toast(`${f.name} taken off the claim. The history keeps a record.`);
      changed();
    } catch (e) {
      toast((e as Error).message, true);
    }
  };

  if (!may && !data.files.length) return null;
  return (
    <section className={`card${over ? " dropping" : ""}`} data-film="files">
      <header style={data.files.length ? undefined : { paddingBottom: 10 }}>
        <h2>Photos and papers</h2>
        <span className="faint">{data.files.length || (may ? (over ? "let go to attach" : "none yet · drop them anywhere on the claim") : "none")}</span>
        <span className="right">
          {may && (
            <button className="btn sm ghost" onClick={() => picker.current?.click()}>
              Attach <kbd>u</kbd>
            </button>
          )}
          <input ref={picker} type="file" multiple hidden accept="image/*,application/pdf,text/plain" onChange={(e) => e.target.files && void add(e.target.files).then(() => (e.target.value = ""))} />
        </span>
      </header>
      {data.files.length > 0 && <div className="body">
        <div className="files">
          {data.files.map((f) => (
            <div key={f.id} className="file">
              <button className="thumb" onClick={() => open(f)} title={`Open ${f.name}`}>
                {f.type.startsWith("image/") ? <Thumb id={f.id} /> : <Icon name="policies" size={22} />}
              </button>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="ellipsis" title={f.name}>
                  {f.name}
                </div>
                <div className="muted" style={{ fontSize: 11.5 }}>
                  {name(f.addedBy)} · {fmtDay(f.addedAt, today)} · {size(f.size)}
                  {f.removedAt && <span className="tone-red"> · taken off {fmtDay(f.removedAt, today)}</span>}
                </div>
              </div>
              {may && (f.addedBy === user.id || user.role === "SUPERVISOR") && (
                <button className="btn sm ghost" onClick={() => remove(f)} title="Take off this claim">
                  <Icon name="cross" size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>}
      {viewing && <Viewer file={viewing} onClose={() => setViewing(null)} />}
    </section>
  );
}

function useFile(id: number) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let made: string | null = null;
    let live = true;
    fileUrl(id).then(
      (u) => {
        made = u;
        if (live) setUrl(u);
        else URL.revokeObjectURL(u);
      },
      () => {},
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [id]);
  return url;
}

function Thumb({ id }: { id: number }) {
  const url = useFile(id);
  return url ? <img src={url} alt="" /> : null;
}

function Viewer({ file, onClose }: { file: Attached; onClose(): void }) {
  const url = useFile(file.id);
  return (
    <Modal title={file.name} onClose={onClose} wide>
      {url && <img src={url} alt={file.name} style={{ maxWidth: "100%", maxHeight: "62vh", objectFit: "contain", alignSelf: "center" }} />}
    </Modal>
  );
}
