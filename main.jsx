
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { supabase } from "./supabase";
import "./style.css";

const phone = "2347044618052";

const fallback = [
  {id:"m1",name:"Waffles, Sausage & Honey",category:"Breakfast",price:5500,available:true},
  {id:"m2",name:"Breakfast Combo",category:"Breakfast",price:6500,available:true},
  {id:"m3",name:"Fiddy Special Breakfast",category:"Breakfast",price:10000,available:true},
  {id:"m4",name:"Chocolate Waffle Treat",category:"Waffles & Pancakes",price:4000,available:true},
  {id:"m5",name:"Chicken Waffle Combo",category:"Waffles & Pancakes",price:5000,available:true},
  {id:"m6",name:"Pancake & Egg Combo",category:"Breakfast",price:3500,available:true},
  {id:"m7",name:"Honey",category:"Sides",price:500,available:true},
  {id:"m8",name:"Baked Beans",category:"Sides",price:1500,available:true},
  {id:"m9",name:"Eggs",category:"Sides",price:1000,available:true},
  {id:"m10",name:"Grilled Chicken",category:"Sides",price:3000,available:true},
  {id:"m11",name:"Sausage",category:"Sides",price:1000,available:true}
];

const money = n =>
  "₦" + Number(n || 0).toLocaleString("en-NG");

const statuses = [
  {value:"pending",label:"Pending"},
  {value:"confirmed",label:"Confirmed"},
  {value:"preparing",label:"Preparing"},
  {value:"ready",label:"Ready"},
  {value:"out for delivery",label:"Out for delivery"},
  {value:"completed",label:"Completed"},
  {value:"cancelled",label:"Cancelled"}
];

const statusLabel = value => {
  const found = statuses.find(
    x => x.value === String(value || "pending").toLowerCase()
  );
  return found ? found.label : value || "Pending";
};

function App() {
  const [menu,setMenu] = useState(fallback);
  const [cart,setCart] = useState({});
  const [category,setCategory] = useState("All");
  const [search,setSearch] = useState("");

  const [session,setSession] = useState(null);
  const [authReady,setAuthReady] = useState(false);
  const [authMode,setAuthMode] = useState("login");
  const [authEmail,setAuthEmail] = useState("");
  const [authPassword,setAuthPassword] = useState("");
  const [authMessage,setAuthMessage] = useState("");
  const [authBusy,setAuthBusy] = useState(false);

  const [name,setName] = useState("");
  const [customerPhone,setCustomerPhone] = useState("");
  const [type,setType] = useState("Pickup");
  const [address,setAddress] = useState("");
  const [payment,setPayment] = useState("Cash");
  const [notes,setNotes] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");

  const [orders,setOrders] = useState([]);
  const [ordersLoading,setOrdersLoading] = useState(false);

  const [chatOpen,setChatOpen] = useState(false);
  const [conversations,setConversations] = useState([]);
  const [activeConversation,setActiveConversation] = useState(null);
  const [chatMessages,setChatMessages] = useState([]);
  const [chatText,setChatText] = useState("");
  const [chatMessage,setChatMessage] = useState("");
  const [chatBusy,setChatBusy] = useState(false);
  const [chatLoading,setChatLoading] = useState(false);

  const isAdmin =
    session?.user?.app_metadata?.role === "admin";

  useEffect(() => {
    supabase.auth.getSession().then(({data,error}) => {
      if (error) console.error(error);
      setSession(data?.session || null);
      setAuthReady(true);
    });

    const {data:{subscription}} =
      supabase.auth.onAuthStateChange((_event,newSession) => {
        setSession(newSession);
        setAuthReady(true);
      });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    supabase
      .from("menu_items")
      .select("id,name,category,price,available")
      .eq("available",true)
      .order("sort_order")
      .then(({data,error}) => {
        if (data?.length) setMenu(data);
        if (error) console.warn("Menu:",error.message);
      });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!session) {
      setOrders([]);
      setConversations([]);
      setActiveConversation(null);
      setChatMessages([]);
      return;
    }

    loadOrders();
    loadConversations();
  }, [session?.user?.id,isAdmin]);

  useEffect(() => {
    if (activeConversation?.id) {
      loadChatMessages(activeConversation.id);
    } else {
      setChatMessages([]);
    }
  }, [activeConversation?.id]);

  const items = useMemo(
    () => menu.filter(x =>
      (category === "All" || x.category === category) &&
      x.name.toLowerCase().includes(search.toLowerCase())
    ),
    [menu,category,search]
  );

  const cartItems = menu
    .filter(x => cart[x.id])
    .map(x => ({...x,qty:cart[x.id]}));

  const subtotal = cartItems.reduce(
    (sum,x) => sum + x.price * x.qty,
    0
  );

  const add = (id,delta) => {
    setCart(old => {
      const next = {...old};
      const quantity = (next[id] || 0) + delta;

      if (quantity <= 0) delete next[id];
      else next[id] = quantity;

      return next;
    });
  };

  async function registerOrLogin(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthMessage("");

    try {
      if (authMode === "signup") {
        const {data,error} = await supabase.auth.signUp({
          email:authEmail.trim(),
          password:authPassword,
          options:{
            data:{full_name:name.trim()}
          }
        });

        if (error) throw error;

        if (!data.session) {
          setAuthMessage(
            "Account created. Please check your email if confirmation is required, then sign in."
          );
        } else {
          setAuthMessage("Your account has been created successfully.");
        }
      } else {
        const {error} = await supabase.auth.signInWithPassword({
          email:authEmail.trim(),
          password:authPassword
        });

        if (error) throw error;
        setAuthMessage("Welcome back!");
      }
    } catch (err) {
      setAuthMessage(err.message || "Unable to continue. Please try again.");
    }

    setAuthBusy(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setCart({});
    setMessage("");
    setChatOpen(false);
    setAuthMessage("You have signed out.");
  }

  async function loadOrders() {
    if (!session) return;

    setOrdersLoading(true);

    let query = supabase
      .from("orders")
      .select("*")
      .order("created_at",{ascending:false});

    if (!isAdmin) {
      query = query.eq("user_id",session.user.id);
    }

    const {data,error} = await query;

    if (error) {
      console.error("Orders:",error);
      setMessage("Could not load orders: " + error.message);
    } else {
      setOrders(data || []);
    }

    setOrdersLoading(false);
  }

  async function updateOrderStatus(orderId,newStatus) {
    const {error} = await supabase
      .from("orders")
      .update({status:newStatus})
      .eq("id",orderId);

    if (error) {
      alert("Could not update order: " + error.message);
      return;
    }

    await loadOrders();
  }

  async function loadConversations() {
    if (!session) return;

    if (isAdmin) {
      const {data,error} = await supabase
        .from("conversations")
        .select("*")
        .order("updated_at",{ascending:false});

      if (error) {
        console.error("Conversations:",error);
        setChatMessage("Could not load conversations: " + error.message);
        return;
      }

      setConversations(data || []);
    } else {
      const {data,error} = await supabase
        .from("conversations")
        .select("*")
        .eq("user_id",session.user.id)
        .order("created_at",{ascending:false})
        .limit(1);

      if (error) {
        console.error("Conversation:",error);
        setChatMessage("Could not load chat: " + error.message);
        return;
      }

      setActiveConversation(data?.[0] || null);
    }
  }

  async function loadChatMessages(conversationId) {
    setChatLoading(true);

    const {data,error} = await supabase
      .from("chat_messages")
      .select("*")
      .eq("conversation_id",conversationId)
      .order("created_at",{ascending:true});

    if (error) {
      setChatMessage("Could not load messages: " + error.message);
    } else {
      setChatMessages(data || []);
    }

    setChatLoading(false);
  }

  async function openConversation(conversation) {
    setActiveConversation(conversation);
    setChatMessage("");
  }

  async function sendChatMessage(e) {
    e.preventDefault();

    if (!session || !chatText.trim()) return;

    setChatBusy(true);
    setChatMessage("");

    try {
      let conversation = activeConversation;

      if (!conversation && !isAdmin) {
        const {data,error} = await supabase
          .from("conversations")
          .insert({
            user_id:session.user.id,
            customer_name:name.trim() || session.user.email,
            customer_phone:customerPhone.trim() || null
          })
          .select()
          .single();

        if (error) throw error;

        conversation = data;
        setActiveConversation(data);
      }

      if (!conversation) {
        throw new Error("Please select a customer conversation.");
      }

      const {error} = await supabase
        .from("chat_messages")
        .insert({
          conversation_id:conversation.id,
          sender_id:session.user.id,
          sender_role:isAdmin ? "admin" : "customer",
          message:chatText.trim()
        });

      if (error) throw error;

      setChatText("");
      await loadChatMessages(conversation.id);
      await loadConversations();
    } catch (err) {
      setChatMessage(err.message || "Message could not be sent.");
    }

    setChatBusy(false);
  }

  async function checkout() {
    if (!session) {
      setMessage("Please sign in before placing an order.");
      return;
    }

    if (!name.trim() || !customerPhone.trim() || !cartItems.length) {
      setMessage("Please enter your name and phone number, then add an item.");
      return;
    }

    if (type === "Delivery" && !address.trim()) {
      setMessage("Please enter your delivery address.");
      return;
    }

    setBusy(true);
    setMessage("");

    const order = {
      user_id:session.user.id,
      customer_name:name.trim(),
      customer_phone:customerPhone.trim(),
      order_type:type,
      delivery_address:type === "Delivery" ? address.trim() : null,
      notes,
      payment_method:payment,
      subtotal,
      delivery_fee:null,
      total:subtotal,
      items:cartItems.map(x => ({
        id:x.id,
        name:x.name,
        price:x.price,
        quantity:x.qty
      })),
      status:"pending"
    };

    try {
      const {error} = await supabase
        .from("orders")
        .insert(order);

      if (error) throw error;

      setCart({});
      setNotes("");
      setMessage(
        "Your order has been placed successfully! Your order status is Pending."
      );

      await loadOrders();
    } catch (err) {
      console.error("Order save error:",err);
      setMessage("We couldn't place your order: " + err.message);
    }

    setBusy(false);
  }

  return (
    <div className="app">
      <header>
        <div className="brandmark">F</div>
        <div>
          <div className="brand">TREATS BY FIDDY</div>
          <div className="tag">WHOLESOME TASTE</div>
        </div>
        <a
          className="whatsapp"
          href={`https://wa.me/${phone}`}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp us
        </a>
      </header>

      <section className="hero">
        <span className="eyebrow">MADE WITH LOVE</span>
        <h1>Your cravings,<br/><em>sorted.</em></h1>
        <p>Fresh bites, sweet treats and good food — order from Treats By Fiddy.</p>
        <a href="#menu" className="cta">Explore menu ↓</a>
      </section>

      {!authReady ? (
        <main><p>Loading your account...</p></main>
      ) : (
        <main>
          <section className="checkout">
            <div className="sectionhead">
              <div>
                <span className="eyebrow">YOUR ACCOUNT</span>
                <h2>{session ? "Welcome!" : authMode === "signup" ? "Create account" : "Customer login"}</h2>
              </div>

              {session && (
                <button onClick={logout}>Sign out</button>
              )}
            </div>

            {session ? (
              <div>
                <p>Signed in as <b>{session.user.email}</b></p>
                {isAdmin ? (
                  <p><b>Shop administrator account</b></p>
                ) : (
                  <p>You can now place orders and chat with our shop.</p>
                )}
              </div>
            ) : (
              <form className="fields" onSubmit={registerOrLogin}>
                {authMode === "signup" && (
                  <label>
                    Your name
                    <input
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="Full name"
                      required
                    />
                  </label>
                )}

                <label>
                  Email address
                  <input
                    type="email"
                    value={authEmail}
                    onChange={e => setAuthEmail(e.target.value)}
                    placeholder="Your email"
                    required
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    value={authPassword}
                    onChange={e => setAuthPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    minLength="6"
                    required
                  />
                </label>

                <button className="place" disabled={authBusy}>
                  {authBusy ? "Please wait..." : authMode === "signup" ? "Create account" : "Sign in"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === "login" ? "signup" : "login");
                    setAuthMessage("");
                  }}
                >
                  {authMode === "login"
                    ? "New customer? Create an account"
                    : "Already registered? Sign in"}
                </button>
              </form>
            )}

            {authMessage && <p className="message">{authMessage}</p>}
          </section>

          <div id="menu">
            <div className="sectionhead">
              <div>
                <span className="eyebrow">OUR MENU</span>
                <h2>Choose your treats</h2>
              </div>
              <span className="count">
                {cartItems.reduce((s,x) => s + x.qty,0)} in cart
              </span>
            </div>

            <input
              className="search"
              placeholder="Search the menu..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <nav className="filters">
              {["All",...new Set(menu.map(x => x.category))].map(c => (
                <button
                  className={category === c ? "active" : ""}
                  onClick={() => setCategory(c)}
                  key={c}
                >
                  {c}
                </button>
              ))}
            </nav>

            <div className="products">
              {items.map(x => (
                <article className="product" key={x.id}>
                  <div className="foodicon">
                    {x.category.toLowerCase().includes("waffle") ? "🧇" :
                     x.category === "Sides" ? "🍗" : "🥞"}
                  </div>

                  <div className="productinfo">
                    <span className="category">{x.category}</span>
                    <h3>{x.name}</h3>
                    <strong>{money(x.price)}</strong>
                  </div>

                  <div className="quantity">
                    {cart[x.id] ? (
                      <>
                        <button onClick={() => add(x.id,-1)}>−</button>
                        <b>{cart[x.id]}</b>
                        <button onClick={() => add(x.id,1)}>+</button>
                      </>
                    ) : (
                      <button className="add" onClick={() => add(x.id,1)}>+</button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>

          <section className="checkout">
            <div className="sectionhead">
              <div>
                <span className="eyebrow">YOUR ORDER</span>
                <h2>Checkout</h2>
              </div>
              <strong className="total">{money(subtotal)}</strong>
            </div>

            {cartItems.length === 0 ? (
              <p className="muted">Your cart is empty. Add something delicious above.</p>
            ) : (
              cartItems.map(x => (
                <div className="cartline" key={x.id}>
                  <span>{x.qty} × {x.name}</span>
                  <b>{money(x.qty * x.price)}</b>
                </div>
              ))
            )}

            {!session && (
              <p>Please sign in or create an account before checkout.</p>
            )}

            <div className="fields">
              <label>
                Your name
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Full name"
                />
              </label>

              <label>
                Phone number
                <input
                  value={customerPhone}
                  onChange={e => setCustomerPhone(e.target.value)}
                  placeholder="Your phone number"
                  inputMode="tel"
                />
              </label>

              <label>
                Order type
                <select value={type} onChange={e => setType(e.target.value)}>
                  <option>Pickup</option>
                  <option>Delivery</option>
                </select>
              </label>

              {type === "Delivery" && (
                <label>
                  Delivery address
                  <textarea
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                    placeholder="Enter your delivery location"
                  />
                </label>
              )}

              <label>
                Payment method
                <select value={payment} onChange={e => setPayment(e.target.value)}>
                  <option>Cash</option>
                  <option>Bank transfer</option>
                </select>
              </label>

              <label>
                Order notes (optional)
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Any special instructions?"
                />
              </label>
            </div>

            <p className="fineprint">
              Delivery fee will be confirmed by the shop based on your location.
              Bank transfer details will be provided when your order is confirmed.
            </p>

            <button
              className="place"
              disabled={busy || !cartItems.length || !session}
              onClick={checkout}
            >
              {busy ? "Submitting..." : "Place order"}
            </button>

            {message && <p className="message">{message}</p>}
          </section>

          {session && (
            <section className="checkout">
              <div className="sectionhead">
                <div>
                  <span className="eyebrow">
                    {isAdmin ? "SHOP MANAGEMENT" : "YOUR ACCOUNT"}
                  </span>
                  <h2>{isAdmin ? "All customer orders" : "My orders"}</h2>
                </div>
                <button onClick={loadOrders}>Refresh</button>
              </div>

              {ordersLoading ? (
                <p>Loading orders...</p>
              ) : orders.length === 0 ? (
                <p>No orders yet.</p>
              ) : (
                orders.map(order => (
                  <article className="product" key={order.id}>
                    <div className="productinfo">
                      <span className="category">Order #{order.id}</span>
                      <h3>{order.customer_name}</h3>
                      <p>{order.customer_phone} · {order.order_type}</p>

                      {order.delivery_address && <p>{order.delivery_address}</p>}

                      <strong>{money(order.total)}</strong>
                      <p>Status: <b>{statusLabel(order.status)}</b></p>

                      <p>
                        {(order.items || order.order_items || []).map(x =>
                          `${x.quantity || x.qty || 1} × ${x.name}`
                        ).join(", ")}
                      </p>
                    </div>

                    {isAdmin && (
                      <select
                        value={String(order.status || "pending").toLowerCase()}
                        onChange={e => updateOrderStatus(order.id,e.target.value)}
                      >
                        {statuses.map(s => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                    )}
                  </article>
                ))
              )}
            </section>
          )}
        </main>
      )}

      <footer>
        <b>TREATS BY FIDDY</b>
        <p>Wholesome Taste · Port Harcourt</p>
        <a href={`tel:+${phone}`}>Call +234 704 461 8052</a>
        <small>© {new Date().getFullYear()} Treats By Fiddy</small>
      </footer>

      {/* FLOATING CHAT BUTTON */}
      <button
        type="button"
        className="floating-chat"
        onClick={() => setChatOpen(!chatOpen)}
        aria-label="Chat with Treats By Fiddy"
      >
        {chatOpen ? "✕ Close chat" : "💬 Chat with us"}
      </button>

      {/* CHAT WINDOW */}
      {chatOpen && (
        <section
          className="chat-window"
          aria-label="Treats By Fiddy chat"
        >
          <div className="chat-header">
            <div>
              <strong>TREATS BY FIDDY</strong>
              <small>
                {isAdmin ? "Shop inbox" : "Customer support"}
              </small>
            </div>

            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close chat"
            >
              ✕
            </button>
          </div>

          {!session ? (
            <div className="chat-login">
              <div style={{fontSize:"32px"}}>💬</div>
              <h3>Let's talk!</h3>
              <p>
                Please sign in or create a customer account to chat with
                Treats By Fiddy.
              </p>
              <button
                type="button"
                onClick={() => {
                  setChatOpen(false);
                  window.scrollTo({top:0,behavior:"smooth"});
                }}
              >
                Sign in or register
              </button>
            </div>
          ) : (
            <>
              {isAdmin && (
                <div className="chat-inbox">
                  <strong>Customer conversations</strong>
                  <button
                    type="button"
                    onClick={loadConversations}
                  >
                    Refresh inbox
                  </button>

                  {conversations.length === 0 ? (
                    <p>No messages from customers yet.</p>
                  ) : (
                    conversations.map(c => (
                      <button
                        type="button"
                        key={c.id}
                        className={
                          activeConversation?.id === c.id
                            ? "conversation active-conversation"
                            : "conversation"
                        }
                        onClick={() => openConversation(c)}
                      >
                        <b>{c.customer_name}</b>
                        <small>{c.customer_phone || "Customer"}</small>
                      </button>
                    ))
                  )}
                </div>
              )}

              {!isAdmin && (
                <div className="chat-welcome">
                  <strong>Welcome to Treats By Fiddy! 👋</strong>
                  <p>
                    Have a question about our menu or your order?
                    Send us a message here.
                  </p>
                </div>
              )}

              <div className="chat-messages">
                {!activeConversation ? (
                  <p className="chat-empty">
                    {isAdmin
                      ? "Choose a customer conversation above to reply."
                      : "Send your first message to start chatting with us."}
                  </p>
                ) : chatLoading ? (
                  <p>Loading messages...</p>
                ) : chatMessages.length === 0 ? (
                  <p className="chat-empty">No messages yet. Say hello!</p>
                ) : (
                  chatMessages.map(m => (
                    <div
                      key={m.id}
                      className={
                        m.sender_role === "admin"
                          ? "chat-bubble shop-bubble"
                          : "chat-bubble customer-bubble"
                      }
                    >
                      <b>
                        {m.sender_role === "admin"
                          ? "Treats By Fiddy"
                          : "You"}
                      </b>
                      <p>{m.message}</p>
                      <small>
                        {new Date(m.created_at).toLocaleString()}
                      </small>
                    </div>
                  ))
                )}
              </div>

              <form className="chat-compose" onSubmit={sendChatMessage}>
                <input
                  value={chatText}
                  onChange={e => setChatText(e.target.value)}
                  placeholder="Type your message..."
                  aria-label="Your message"
                  disabled={isAdmin && !activeConversation}
                />
                <button
                  type="submit"
                  disabled={
                    chatBusy ||
                    !chatText.trim() ||
                    (isAdmin && !activeConversation)
                  }
                >
                  {chatBusy ? "..." : "Send"}
                </button>
              </form>

              {chatMessage && (
                <p className="chat-error">{chatMessage}</p>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App/>);
