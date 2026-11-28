import Icon from "./Icon.jsx";
import { clockTime } from "../utils/format.js";

// A bar that stays at the top of every screen with who is logged in,
// whether they have a ticket, where they are and the time in Munich.
export default function TopBar({ user, now }) {
  return (
    <header className="v2top">
      <span className="v2avatar">{user.username.slice(0, 1).toUpperCase()}</span>
      <span className="v2top__who">
        <span className="v2top__line">
          <strong>{user.username}</strong>
          <span className={user.hasTicket ? "v2pill v2pill--blue" : "v2pill v2pill--green"}>
            {user.hasTicket ? "D-Ticket" : "Walk, bike, car"}
          </span>
        </span>
        <span className="v2top__sub">
          <Icon name="pin" size={11} /> {user.location ? user.location.name : "No location"} · {clockTime(now)}
        </span>
      </span>
    </header>
  );
}
