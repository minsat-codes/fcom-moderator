# ModBot – AI Moderator for F-commerce (demo v0.1)

## Run it
Terminal 1:
    cd server
    npm start            (runs on http://localhost:5000)

Terminal 2:
    cd client
    npm install          (only the first time)
    npm run dev          (open the link it shows, usually http://localhost:5173)

## Demo script (customer chat)
1. hi
2. panjabi lagbe
3. L size 2 ta
4. name: Rahim Uddin
5. 01711111111                      <- this number has past COD returns -> HIGH risk
6. address: House 12, Road 5, Agrabad, Chattogram
7. confirm
Then click "New customer" and order with 01912345678 and a Dhaka address -> LOW risk.
Click "Book courier" in the dashboard -> status Booked + tracking number.

## Done in v0.1
- Chat auto-reply (price list, product, size, quantity, name, phone, address)
- Order summary + confirm, delivery charge by Dhaka/outside
- Fraud risk score with reasons (hover the badge)
- Seller dashboard: stats, orders, mock courier booking

## Next
- Express + MongoDB, LLM for message understanding, real Messenger webhook,
  Steadfast API, login for sellers, product management page, deploy.
