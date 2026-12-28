# Phase 7: AI tools

**Maqsad:** wo features jo BridgeForge ko alag banayen. Rule: AI sirf plan deta hai, user approve karta hai, aur ek Undo se sab wapas.

## 7.1 Claude planner
- `backend/ai/planner.js` ke offline rules ki jagah Claude API, same `{ notes, edit }` shakal mein.
- Jawab validate ho; sirf maloom operations chalen.
- API key user settings mein, code ya git mein nahi. Internet na ho to offline rules.

## 7.2 MCP server
- `backend/mcp`: timeline parhna, cut, effect, caption, export ke tools, taake Claude app ko chala sake.
- Alag `package.json` nahi (project rule).

## 7.3 Smart editing
- Silence aur filler words hatana (mojood silence + Phase 4 transcript).
- Scene detect ke baad clip par auto split.
- Auto reframe: face follow karke 9:16 aur 1:1.
- Lambi video se shorts ke liye behtareen hisse suggest karna.
- Kharab shots (blur, andhera, frozen) par nishan.

## 7.4 AI Director presets
- Shorts, documentary, ad: ek click par poora plan, preview ke sath.

**Done jab:** "is video ka 30 second ka short banao" likhne par qabil-e-review plan mile.
