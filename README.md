# Treats By Fiddy — ordering web app

This is a Vite + React installable web app starter, already configured with the Supabase Project URL and browser-safe publishable key supplied by the owner.

## Deploy free with Cloudflare Pages
1. Create a GitHub repository and upload these project files.
2. In Cloudflare, open Workers & Pages → Create → Pages → Connect to Git.
3. Select the repository.
4. Build command: `npm run build`
5. Build output directory: `dist`
6. Deploy.

## Notes
- The app reads available products from `menu_items`; if the table is empty/unavailable, it displays the included sample menu.
- Checkout inserts an order into `orders`, then opens WhatsApp with the order summary for the customer to send.
- Delivery fee is confirmed by the shop; no route/distance calculation is included.
- Cash and bank transfer are order preferences only; payment is not automatically processed or verified.
- Do not add a Supabase secret/service-role key to browser code.
- Admin account setup and admin dashboard are not included in this simplified customer storefront.
- Test the full order flow before sharing the public app URL.
