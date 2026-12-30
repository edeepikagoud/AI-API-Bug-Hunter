
# AI API Bug Hunter 🚀

### AI-Powered API Testing and Bug Detection System

AI API Bug Hunter is a web-based platform designed to test APIs, identify potential issues, and provide AI-powered explanations to help developers understand and troubleshoot API errors.

## ✨ Features

- Supports GET, POST, PUT and DELETE methods.
- Tests API endpoints.
- Detects HTTP status code errors.
- Measures API response time.
- Displays API response data.
- Provides AI-powered error analysis using Google Gemini.
- Maintains test history.
- Generates PDF and JSON reports.
- Provides an interactive dashboard.

## 🛠️ Technologies Used

**Frontend**
- HTML
- CSS
- JavaScript

**Backend**
- Python
- Flask

**AI Integration**
- Google Gemini API

## 📁 Project Structure

```text
AI-API-Bug-Hunter/
│
├── app.py
├── requirements.txt
│
├── modules/
│   ├── bug_detector.py
│   └── gemini_analyzer.py
│
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── script.js
│
└── templates/
    └── index.html
```

## ⚙️ Installation and Setup

1. Clone the repository:

```bash
git clone https://github.com/edeepikagoud/AI-API-Bug-Hunter.git
```

2. Open the project folder:

```bash
cd AI-API-Bug-Hunter
```

3. Install dependencies:

```bash
pip install -r requirements.txt
```

4. Create a `.env` file and add your Gemini API key:

```text
GEMINI_API_KEY=your_api_key_here
```

Never share your actual API key publicly.

5. Run the application:

```bash
python app.py
```

6. Open your browser:

```text
http://127.0.0.1:5000
```

## 🎯 Project Objective

To simplify API testing and debugging by combining automated API validation with AI-powered explanations, helping developers identify and understand API issues efficiently.

## 👩‍💻 Project Status

Developed as a Computer Science Engineering mini project.
