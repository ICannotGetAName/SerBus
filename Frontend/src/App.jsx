import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { useMessages, useNow, useRoute } from "./utils/hooks.js";
import { liveState } from "./utils/trip.js";
import { conversations, otherUser, isUnread } from "./utils/chat.js";
import { fetchFriends } from "./api/friendApi.js";
import config from "./config.js";
import Navbar from "./components/Navbar.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import MapPage from "./pages/MapPage.jsx";
import MessagePage from "./pages/MessagePage.jsx";
import ChatPage from "./pages/ChatPage.jsx";
import ComposePage from "./pages/ComposePage.jsx";
import FriendsPage from "./pages/FriendsPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import TopBar from "./components/TopBar.jsx";

function SignedInApp({ user }) {
  const { route, navigate } = useRoute();
  const { messages, incoming, offset, error, loaded, refresh } = useMessages();
  const now = useNow();
  const serverNow = now + offset;

  // Friends are the people a message can be sent to. Requests arrive and get
  // answered on other devices, so the list is refreshed regularly.
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [friendsError, setFriendsError] = useState("");
  const friendRequests = useRef({ sent: 0, applied: 0 });
  const loadFriends = useCallback(async () => {
    const requestId = ++friendRequests.current.sent;
    try {
      const data = await fetchFriends();
      if (requestId < friendRequests.current.applied) return;
      friendRequests.current.applied = requestId;
      setFriends(data.friends);
      setRequests({ incoming: data.incoming, outgoing: data.outgoing });
      setFriendsError("");
    } catch (err) {
      if (requestId >= friendRequests.current.applied) setFriendsError(err.message);
    }
  }, []);
  useEffect(() => {
    loadFriends();
    const timer = setInterval(loadFriends, config.FRIENDS_POLL_MS);
    return () => clearInterval(timer);
  }, [loadFriends, route.page]);

  const [cameFromMap, setCameFromMap] = useState(false);

  const live = useMemo(
    () => messages.map((message) => ({ message, state: liveState(message, serverNow) })),
    [messages, serverNow]
  );

  // The text of an arrived message is only sent by the server after arrival,
  // so fetch again as soon as one arrives.
  // The same goes for the events a message picks up as it passes them.
  const needsUnlock = live.some(
    ({ message, state }) =>
      (state.arrived && message.body == null) || state.finds.some((f) => f.passed && !f.collected)
  );
  useEffect(() => {
    if (needsUnlock) refresh();
  }, [needsUnlock, refresh]);

  // A message opened by its link may be newer than the last refresh.
  const openId = route.page === "message" ? route.param : null;
  const openMissing = openId != null && loaded && !messages.some((m) => String(m.id) === openId);
  useEffect(() => {
    if (openMissing) refresh();
    // Only once per opened message; the regular refresh takes over afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, openMissing && loaded]);

  // Arrived messages from others that I have not opened yet.
  const unreadTotal = live.filter(isUnread).length;

  // Remember where a message was opened from, so Back returns there.
  const open = (id) => {
    setCameFromMap(route.page === "map");
    navigate("message", String(id));
  };
  const openChat = (id) => navigate("chat", String(id));

  let page;
  if (route.page === "message") {
    const entry = live.find((l) => String(l.message.id) === route.param) || null;
    page = (
      <MessagePage
        entry={entry}
        loaded={loaded}
        onBack={() => (cameFromMap ? navigate("map") : entry ? openChat(otherUser(entry.message).id) : navigate("home"))}
        onChanged={refresh}
        // A reply is written in the chat with that person.
        onReply={(message) => openChat(message.sender.id)}
      />
    );
  } else if (route.page === "compose") {
    page = (
      <ComposePage friends={friends} onBack={() => navigate("home")} onFriends={() => navigate("friends")}
        onProfile={() => navigate("profile")} onSent={async (message) => {
          await refresh();
          openChat(message.recipient.id);
        }} />
    );
  } else if (route.page === "chat") {
    const chat = conversations(live).find((c) => String(c.user.id) === route.param) || null;
    const friend = friends.find((f) => String(f.id) === route.param) || null;
    page = (
      <ChatPage
        key={route.param}
        chat={chat}
        friend={friend}
        name={friend?.username ?? chat?.user.username ?? ""}
        onBack={() => navigate("home")}
        onOpen={open}
        onProfile={() => navigate("profile")}
        onRead={refresh}
        coming={incoming[route.param] ?? 0}
        onSent={refresh}
      />
    );
  } else if (route.page === "map") {
    page = (
      <MapPage user={user} friends={friends} live={live} loaded={loaded} error={error} initialId={route.param}
        onProfile={() => navigate("profile")} onWrite={() => navigate("compose")}
        onChanged={refresh} onOpen={open} onOpenChat={openChat} />
    );
  } else if (route.page === "friends") {
    page = <FriendsPage friends={friends} requests={requests} onChanged={loadFriends} onOpenChat={openChat} />;
  } else if (route.page === "profile") {
    page = <ProfilePage live={live} />;
  } else {
    page = (
      <HomePage
        user={user}
        friends={friends}
        onProfile={() => navigate("profile")}
        live={live}
        incoming={incoming}
        loaded={loaded}
        error={error}
        onOpenChat={openChat}
        onCompose={() => navigate("compose")}
        onTrack={(id) => navigate("map", String(id))}
        onFriends={() => navigate("friends")}
      />
    );
  }

  return (
    <>
      <div className={`screen screen--${route.page}`}>
        {friendsError && ["friends", "compose"].includes(route.page) && (
          <p className="error" role="alert">{friendsError} <button type="button" className="link" onClick={loadFriends}>Retry</button></p>
        )}
        {page}
      </div>
      {!["chat", "compose"].includes(route.page) && (
        <Navbar page={route.page === "message" ? (cameFromMap ? "map" : "home") : route.page} onNavigate={navigate}
          badges={{ home: unreadTotal, friends: requests.incoming.length }} />
      )}
    </>
  );
}

function Handset() {
  const { user } = useAuth();
  return (
    <div className="phone-stage">
      <div className="iphone-shell">
        <span className="iphone-rail" aria-hidden="true" />
        <div className="handset">
          <TopBar />
          {user ? <SignedInApp key={user.id} user={user} /> : <LoginPage />}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return <AuthProvider><Handset /></AuthProvider>;
}
