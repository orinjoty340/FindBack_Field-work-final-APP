# FindBack Messaging Setup (Bangla)

এই ZIP-এ আগের app-এর theme ও existing screens রেখে Messaging feature যোগ করা হয়েছে।

## গুরুত্বপূর্ণ: Backend deploy করতে হবে

App-এর API URL বর্তমানে `https://findback-lostandfound.onrender.com`। তাই নতুন chat feature কাজ করতে Render-এ এই ZIP-এর updated `backend` folder deploy করতে হবে। শুধু Expo app চালালে নতুন API পাওয়া যাবে না।

1. Render-এর FindBack backend service-এর সঙ্গে যুক্ত GitHub repository-তে এই ZIP-এর updated project-এর সব পরিবর্তন push করো (বিশেষ করে `backend/models/Conversation.js`, `backend/routes/messageRoutes.js`, `backend/server.js`)।
2. Render service-এর Root Directory যদি `backend` হয়, সেটি আগের মতোই রাখো। Build command `npm install`, Start command `node server.js` (তোমার service-এ আগে যা ছিল সেটিই বজায় রাখো)।
3. Render deploy সফল হলে browser-এ `https://findback-lostandfound.onrender.com/api/health` খুলে API সচল আছে কি না দেখো।
4. এরপর project folder-এ terminal খুলে চালাও:

```bash
npm install
npx expo start -c
```

## Messaging কোথায় পাওয়া যাবে

- Home screen-এর **Messages** quick action থেকে Inbox খুলবে।
- Public report card-এর **Message Owner** button চাপলে ঐ report-এর owner-এর সঙ্গে chat শুরু হবে।
- Chat screen পাঁচ সেকেন্ড পরপর নতুন message refresh করে; এটি WebSocket-based instant push নয়।
- Message history MongoDB-তে Conversation collection-এ থাকবে।

## Notes

- User login না থাকলে Messages/Chat খুলতে login করতে হবে।
- নিজের report-এ নিজে message করা যাবে না।
- Report active থাকতে হবে; resolved report-এ নতুন conversation শুরু হবে না।
- Existing `.env` / Render environment variables বদলানোর দরকার নেই; নতুন dependency-ও যোগ করা হয়নি।
