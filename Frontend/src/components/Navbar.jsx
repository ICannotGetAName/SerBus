import Icon from "./Icon.jsx";

// Bottom tab bar.
const TABS = [
  { page: "home", label: "Chats", icon: "mail" },
  { page: "map", label: "Map", icon: "map" },
  { page: "friends", label: "Friends", icon: "users" },
  { page: "profile", label: "Me", icon: "user" },
];

// badges: { [page]: number } shows a count on that tab, for things to answer.
export default function Navbar({ page, onNavigate, badges = {} }) {
  return (
    <nav className="tabs">
      {TABS.map((tab) => (
        <button
          key={tab.page}
          type="button"
          className={tab.page === page ? "tab tab--active" : "tab"}
          onClick={() => onNavigate(tab.page)}
        >
          <span className="tab__icon">
            <Icon name={tab.icon} size={22} />
            {badges[tab.page] > 0 && <span className="tab__badge">{badges[tab.page]}</span>}
          </span>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
