import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { useMessages, useNow, useRoute } from "./utils/hooks.js";
import { liveState } from "./utils/trip.js";
import { conversations, otherUser } from "./utils/chat.js";
import { fetchFriends } from "./api/friendApi.js";
import config from "./config.js";
import Navbar from "./components/Navbar.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import MapPage from "./pages/MapPage.jsx";
import MessagePage from "./pages/MessagePage.jsx";
import ChatPage from "./pages/ChatPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";

function Shell() {
  const { user } = useAuth();
  const { route, navigate } = useRoute();
  const { messages, offset, error, loaded, refresh } = useMessages(Boolean(user));
  const now = useNow();
  const serverNow = now + offset;

  // Refresh friendships and pending requests, including answers from others.
  const userId = user?.id;
  const [friendList, setFriendList] = useState({ userId: null, friends: [], incoming: [], outgoing: [], loaded: false, error: "" });
  const currentUserId = useRef(userId);
  currentUserId.current = userId;
  // An empty list before loading (or after an error) says nothing about whether
  // this person is a friend. Keep that separate from confirmed membership.
  const friends = friendList.userId === userId ? friendList.friends : [];
  const incomingRequests = friendList.userId === userId ? friendList.incoming : [];
  const outgoingRequests = friendList.userId === userId ? friendList.outgoing : [];
  const friendsLoaded = friendList.userId === userId && friendList.loaded;
  const friendsError = friendList.userId === userId ? friendList.error : "";
  const loadFriends = useCallback(async () => {
    if (userId == null) return;
    try {
      const data = await fetchFriends();
      if (currentUserId.current !== userId) return;
      setFriendList({ userId, friends: data.friends, incoming: data.incoming, outgoing: data.outgoing, loaded: true, error: "" });
    } catch (err) {
      if (currentUserId.current !== userId) return;
      setFriendList((previous) => ({
        userId,
        friends: previous.userId === userId ? previous.friends : [],
        incoming: previous.userId === userId ? previous.incoming : [],
        outgoing: previous.userId === userId ? previous.outgoing : [],
        loaded: previous.userId === userId && previous.loaded,
        error: err.message || "Could not load your friends",
      }));
    }
  }, [userId]);
  useEffect(() => {
    if (userId == null) return undefined;
    loadFriends();
    const timer = setInterval(loadFriends, config.FRIENDS_POLL_MS);
    return () => clearInterval(timer);
  }, [userId, route.page, loadFriends]);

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

  if (!user) return <LoginPage />;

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
  } else if (route.page === "chat") {
    const chat = conversations(live).find((c) => String(c.user.id) === route.param) || null;
    const friend = friends.find((f) => String(f.id) === route.param) || null;
    page = (
      <ChatPage
        key={`${userId}:${route.param}`}
        chat={chat}
        friend={friend}
        name={friend?.username ?? chat?.user.username ?? ""}
        friendsLoaded={friendsLoaded}
        friendsError={friendsError}
        contactId={Number(route.param)}
        requestStatus={incomingRequests.some((r) => String(r.id) === route.param) ? "incoming" : outgoingRequests.some((r) => String(r.id) === route.param) ? "outgoing" : null}
        onRefreshFriends={loadFriends}
        onBack={() => navigate("home")}
        onOpen={open}
        onProfile={() => navigate("profile")}
        onSent={async (message) => {
          await refresh();
          open(message.id);
        }}
      />
    );
  } else if (route.page === "map") {
    page = <MapPage live={live} loaded={loaded} onOpen={open} />;
  } else if (route.page === "profile") {
    page = <ProfilePage />;
  } else {
    page = (
      <HomePage
        key={userId}
        user={user}
        friends={friends}
        incomingRequests={incomingRequests}
        outgoingRequests={outgoingRequests}
        onProfile={() => navigate("profile")}
        live={live}
        loaded={loaded}
        error={error}
        friendsError={friendsError}
        onRefreshFriends={loadFriends}
        onOpenChat={openChat}
        onFriendsChanged={loadFriends}
      />
    );
  }

  return (
    <div className="phone">
      {page}
      {route.page !== "chat" && (
        <Navbar page={route.page === "message" ? (cameFromMap ? "map" : "home") : route.page} onNavigate={(p) => navigate(p)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
