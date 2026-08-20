# AnemiaCheck AI

Prototype screening app for a hackathon demo.

## Run frontend

```bash
npm install
npm run dev
```

## Run backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

Set `NEXT_PUBLIC_API_BASE=http://localhost:8000` if needed.
