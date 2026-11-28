const portraits = new Set(["anna", "ben", "clara", "mila", "leo"]);
const shades = ["#e1ebf8", "#cde2d2", "#fae0b5", "#c9dff4", "#eed1d6"];

export function portraitUrl(name = "") {
  const key = name.toLowerCase();
  return portraits.has(key) ? `/studio/${key}.webp` : null;
}

export default function Avatar({ name = "", className = "" }) {
  const url = portraitUrl(name);
  const index = Array.from(name).reduce((hash, character) => (hash * 31 + character.codePointAt(0)) >>> 0, 0);
  return (
    <span className={`hf-portrait ${className}`} style={{ backgroundColor: shades[index % shades.length] }} aria-hidden="true">
      <span>{Array.from(name)[0]?.toUpperCase()}</span>
      {url && <img key={url} src={url} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
    </span>
  );
}
