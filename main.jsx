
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

function App() {
  const [menu,setMenu] = useState(fallback);
  const [cart,setCart] = useState({});
  const [category,setCategory] = useState("All");
  const [name,setName] = useState("");
  const [customerPhone,setCustomerPhone] = useState("");
  const [type,setType] = useState("Pickup");
  const [address,setAddress] = useState("");
  const [payment,setPayment] = useState("Cash");
  const [notes,setNotes] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [search,setSearch] = useState("");

  useEffect(() => {
    supabase
      .from("menu_items")
      .select("id,name,category,price,available")
      .eq("available",true)
      .order("sort_order")
      .then(({data,error}) => {
        if (data?.length) setMenu(data);
        if (error) console.warn(error.message);
      });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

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
      customer_name: name.trim(),
      customer_phone: customerPhone.trim(),
      order_type: type,
      delivery_address: type === "Delivery" ? address.trim() : null,
      notes,
      payment_method: payment,
      subtotal,
      delivery_fee: null,
      total: subtotal,
      items: cartItems.map(x => ({
        id: x.id,
        name: x.name,
        price: x.price,
        quantity: x.qty
      }))
    };

    try {
      const {error} = await supabase
        .from("orders")
        .insert(order);

      if (error) {
        console.error("Order save error:", error);
        setMessage("We couldn't save the order. Please try again or order through WhatsApp.");
        setBusy(false);
        return;
      }

      const ref = "Pending";

      const lines = cartItems.map(x =>
        `${x.qty} x ${x.name} — ${money(x.price * x.qty)}`
      ).join("\n");

      const msg =
        `Hello Treats By Fiddy! I'd like to place an order.\n` +
        `Order: ${ref}\n` +
        `Name: ${name}\n` +
        `Phone: ${customerPhone}\n` +
        `Type: ${type}\n` +
        `${type === "Delivery" ? "Address: " + address + "\n" : ""}` +
        `Items:\n${lines}\n` +
        `Subtotal: ${money(subtotal)}\n` +
        `Payment: ${payment}\n` +
        `Notes: ${notes}\n` +
        `Please confirm my order and delivery fee.`;

      setBusy(false);
      setMessage("Order saved. WhatsApp will open so you can send it to the shop.");

      setCart({});

      window.location.href =
        `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;

    } catch (err) {
      console.error("Checkout error:", err);
      setBusy(false);
      setMessage("Something went wrong. Please try again or order through WhatsApp.");
    }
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

      <main id="menu">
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
                {x.category.includes("Waffle") ? "🧇" :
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

          <button className="place" disabled={busy || !cartItems.length} onClick={checkout}>
            {busy ? "Submitting..." : "Place order on WhatsApp →"}
          </button>

          {message && <p className="message">{message}</p>}
        </section>
      </main>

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
