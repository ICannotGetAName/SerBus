import Icon from "./Icon.jsx";
// Bottom tab bar.
const TABS = [
  { page: "home", label: "Chats", icon: "mail" },
  { page: "map", label: "Map", icon: "map" },
  { page: "profile", label: "Me", icon: "user" },
];

export default function Navbar({ page, onNavigate }) {
  return (
    <nav className="tabs">
      {TABS.map((tab) => (
        <button
          key={tab.page}
          type="button"
          className={tab.page === page ? "tab tab--active" : "tab"}
          onClick={() => onNavigate(tab.page)}
        >
          <Icon name={tab.icon} size={22} />
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
