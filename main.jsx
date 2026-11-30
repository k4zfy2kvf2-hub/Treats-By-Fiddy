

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

const money = n => "₦" + Number(n || 0).toLocaleString("en-NG");

const statuses = [
  "Pending",
  "Confirmed",
  "Preparing",
  "Ready",
  "Out for delivery",
  "Completed",
  "Cancelled"
];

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

  const [conversations,setConversations] = useState([]);
  const [activeConversation,setActiveConversation] = useState(null);
  const [chatMessages,setChatMessages] = useState([]);
  const [chatText,setChatText] = useState("");
  const [chatMessage,setChatMessage] = useState("");
  const [chatBusy,setChatBusy] = useState(false);

  const isAdmin = session?.user?.app_metadata?.role === "admin";

  useEffect(() => {
    supabase.auth.getSession().then(({data}) => {
      setSession(data.session);
      setAuthReady(true);
    });

    const {data:{subscription}} = supabase.auth.onAuthStateChange(
      (_event,newSession) => {
        setSession(newSession);
        setAuthReady(true);
      }
    );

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
          setAuthMessage("Account created. Check your email to confirm your account, then sign in.");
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
        return;
      }

      setActiveConversation(data?.[0] || null);
    }
  }

  async function loadChatMessages(conversationId) {
    const {data,error} = await supabase
      .from("chat_messages")
      .select("*")
      .eq("conversation_id",conversationId)
      .order("created_at",{ascending:true});

    if (error) {
      setChatMessage("Could not load messages: " + error.message);
      return;
    }

    setChatMessages(data || []);
  }

  async function openConversation(conversation) {
    setActiveConversation(conversation);
    await loadChatMessages(conversation.id);
  }

  async function sendChatMessage(e) {
    e.preventDefault();

    if (!chatText.trim() || !session) return;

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
        throw new Error("Select a customer conversation first.");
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
    (s,x) => s + x.price * x.qty,
    0
  );

  const add = (id,delta) => {
    setCart(old => {
      const next = {...old};
      const n = (next[id] || 0) + delta;
      if (n <= 0) delete next[id];
      else next[id] = n;
      return next;
    });
  };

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
      const {data,error} = await supabase
        .from("orders")
        .insert(order)
        .select()
        .single();

      if (error) throw error;

      setCart({});
      setNotes("");
      setMessage("Your order has been placed successfully! Your order status is Pending.");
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
        <a className="whatsapp" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer">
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
        <>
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
                      <input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" required/>
                    </label>
                  )}

                  <label>
                    Email address
                    <input type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="Your email" required/>
                  </label>

                  <label>
                    Password
                    <input type="password" value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="At least 6 characters" minLength="6" required/>
                  </label>

                  <button className="place" disabled={authBusy}>
                    {authBusy ? "Please wait..." : authMode === "signup" ? "Create account" : "Sign in"}
                  </button>

                  <button type="button" onClick={() => {
                    setAuthMode(authMode === "login" ? "signup" : "login");
                    setAuthMessage("");
                  }}>
                    {authMode === "login" ? "New customer? Create an account" : "Already registered? Sign in"}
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

              {!session && <p>Please sign in or create an account before checkout.</p>}

              <div className="fields">
                <label>
                  Your name
                  <input value={name} onChange={e => setName(e.target.value)} placeholder="Full name"/>
                </label>

                <label>
                  Phone number
                  <input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="Your phone number" inputMode="tel"/>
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
                    <textarea value={address} onChange={e => setAddress(e.target.value)} placeholder="Enter your delivery location"/>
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
                  <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any special instructions?"/>
                </label>
              </div>

              <p className="fineprint">
                Delivery fee will be confirmed by the shop based on your location.
                Bank transfer details will be provided when your order is confirmed.
              </p>

              <button className="place" disabled={busy || !cartItems.length || !session} onClick={checkout}>
                {busy ? "Submitting..." : "Place order"}
              </button>

              {message && <p className="message">{message}</p>}
            </section>

            {session && (
              <section className="checkout">
                <div className="sectionhead">
                  <div>
                    <span className="eyebrow">{isAdmin ? "SHOP MANAGEMENT" : "YOUR ACCOUNT"}</span>
                    <h2>{isAdmin ? "All customer orders" : "My orders"}</h2>
                  </div>
                  <button onClick={loadOrders}>Refresh</button>
                </div>

                {ordersLoading ? <p>Loading orders...</p> :
                 orders.length === 0 ? <p>No orders yet.</p> :
                 orders.map(order => (
                  <article className="product" key={order.id}>
                    <div className="productinfo">
                      <span className="category">Order #{order.id}</span>
                      <h3>{order.customer_name}</h3>
                      <p>{order.customer_phone} · {order.order_type}</p>
                      {order.delivery_address && <p>{order.delivery_address}</p>}
                      <strong>{money(order.total)}</strong>
                      <p>Status: <b>{order.status || "Pending"}</b></p>
                      <p>{(order.items || order.order_items || []).map(x =>
                        `${x.quantity || x.qty || 1} × ${x.name}`
                      ).join(", ")}</p>
                    </div>

                    {isAdmin && (
                      <select
                        value={order.status || "Pending"}
                        onChange={e => updateOrderStatus(order.id,e.target.value)}
                      >
                        {statuses.map(s => <option key={s}>{s}</option>)}
                      </select>
                    )}
                  </article>
                ))}
              </section>
            )}

            {session && (
              <section className="checkout">
                <div className="sectionhead">
                  <div>
                    <span className="eyebrow">CUSTOMER SUPPORT</span>
                    <h2>{isAdmin ? "Customer conversations" : "Chat with Treats By Fiddy"}</h2>
                  </div>
                  <button onClick={loadConversations}>Refresh</button>
                </div>

                {isAdmin && (
                  <div>
                    {conversations.length === 0 ? <p>No customer conversations yet.</p> :
                      conversations.map(c => (
                        <button
                          key={c.id}
                          onClick={() => openConversation(c)}
                          style={{display:"block",width:"100%",margin:"8px 0",padding:"12px",textAlign:"left"}}
                        >
                          {c.customer_name} · {c.customer_phone || "No phone"}
                        </button>
                      ))
                    }
                  </div>
                )}

                {!isAdmin && !activeConversation && (
                  <p>Send us a message below to start a conversation with the shop.</p>
                )}

                {activeConversation && (
                  <div style={{padding:"12px",maxHeight:"300px",overflowY:"auto"}}>
                    {chatMessages.map(m => (
                      <div key={m.id} style={{padding:"8px",margin:"6px 0",borderRadius:"8px",background:m.sender_role === "admin" ? "#fff0b3" : "#eeeeee"}}>
                        <b>{m.sender_role === "admin" ? "Treats By Fiddy" : "You"}</b>
                        <p>{m.message}</p>
                        <small>{new Date(m.created_at).toLocaleString()}</small>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={sendChatMessage} className="fields">
                  <label>
                    Message
                    <textarea value={chatText} onChange={e => setChatText(e.target.value)} placeholder="Type your message..." required/>
                  </label>
                  <button className="place" disabled={chatBusy || !chatText.trim()}>
                    {chatBusy ? "Sending..." : "Send message"}
                  </button>
                </form>

                {chatMessage && <p className="message">{chatMessage}</p>}
              </section>
            )}
          </main>
        </>
      )}

      <footer>
        <b>TREATS BY FIDDY</b>
        <p>Wholesome Taste · Port Harcourt</p>
        <a href={`tel:+${phone}`}>Call +234 704 461 8052</a>
        <small>© {new Date().getFullYear()} Treats By Fiddy</small>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App/>);
