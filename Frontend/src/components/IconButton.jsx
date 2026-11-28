import Icon from "./Icon.jsx";

// A button that shows only an icon. `label` is what it does, in words: read
// out by screen readers and shown when the pointer rests on it.
// tone: "plain" | "solid" | "danger" | "quiet"
export default function IconButton({ icon, label, tone = "plain", size = 22, type = "button", ...rest }) {
  return (
    <button type={type} className={`iconbtn iconbtn--${tone}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={size} />
    </button>
  );
}
