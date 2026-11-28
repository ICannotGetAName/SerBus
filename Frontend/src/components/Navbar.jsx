import Icon from "./Icon.jsx";

// Bottom tab bar.
const TABS = [
  { page: "home", label: "Chat", icon: "mail" },
  { page: "map", label: "Map", icon: "map" },
  { page: "friends", label: "Friends", icon: "users" },
  { page: "profile", label: "Profile", icon: "user" },
];

// badges: { [page]: number } shows a count on that tab, for things to answer.
export default function Navbar({ page, onNavigate, badges = {} }) {
  return (
    <nav className="studio-tabs" aria-label="Main navigation">
      {TABS.map((tab) => (
        <button
          key={tab.page}
          type="button"
          aria-current={tab.page === page ? "page" : undefined}
          onClick={() => onNavigate(tab.page)}
        >
          <span className="tab__icon">
            <Icon name={tab.icon} size={17} />
            {badges[tab.page] > 0 && <span className="tab__badge">{badges[tab.page]}</span>}
          </span>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
