import { useState } from "react";
import { qualityLabel, show } from "../compartido/format";
import { type Entry, payloadOf } from "../compartido/vivo";
import { lecturaCorta } from "./rotulos";

export function coordinates(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  if (!value.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1000)) return null;
  if (value[0] >= value[2] || value[1] >= value[3]) return null;
  return value;
}

/** The other objects of the same kind the model located but did not inspect. */
export function others(value: unknown): number[][] {
  return Array.isArray(value) ? value.map(coordinates).filter((box): box is number[] => box !== null) : [];
}

export function OtherBoxes({ boxes }: { boxes: number[][] }) {
  return (
    <>
      {boxes.map((box) => (
        <div
          key={box.join(",")}
          className="bounding-box other"
          title="Localizado, no inspeccionado"
          style={{ left: `${box[0] / 10}%`, top: `${box[1] / 10}%`, width: `${(box[2] - box[0]) / 10}%`, height: `${(box[3] - box[1]) / 10}%` }}
        />
      ))}
    </>
  );
}

export function InspectionImage({ entry, file, url }: { entry: Entry | undefined; file: string; url: string }) {
  const [zoom, setZoom] = useState(1);
  const p = payloadOf(entry);
  const box = coordinates(p.bbox_2d);
  const reading = lecturaCorta(p.value, typeof p.unit === "string" ? p.unit : undefined, p);

  return (
    <figure className="inspection-image">
      <div className="image-toolbar">
        <span />
        <div className="actions">
          <button className="btn small" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))} aria-label="Reducir imagen">
            −
          </button>
          <button className="btn small" disabled={zoom >= 4} onClick={() => setZoom((z) => Math.min(4, z + 0.5))} aria-label="Ampliar imagen">
            +
          </button>
          <button className="btn small" disabled={zoom === 1} onClick={() => setZoom(1)}>
            Restablecer
          </button>
        </div>
      </div>
      <div className="vision-image-viewport">
        <div className="vision-image-canvas" style={{ width: `${zoom * 100}%` }}>
          <img src={url} alt={`Caso ${file}`} />
          {box && <OtherBoxes boxes={others(p.other_boxes)} />}
          {box && (
            <div
              className={`bounding-box ${p.quality === "good" ? "ok" : "warn"}`}
              style={{ left: `${box[0] / 10}%`, top: `${box[1] / 10}%`, width: `${(box[2] - box[0]) / 10}%`, height: `${(box[3] - box[1]) / 10}%` }}
            >
              <span>{`${show(p.poi)} · ${reading} · ${qualityLabel(p.quality)}`}</span>
            </div>
          )}
        </div>
      </div>
    </figure>
  );
}
