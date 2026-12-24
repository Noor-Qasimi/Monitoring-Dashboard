# HTTP Sentinel — HTTP Monitoring Dashboard

**Internet Engineering — Frontend Assignment**

HTTP Sentinel is a responsive web interface for registering monitored URLs,
viewing their status, updating monitoring settings, and displaying daily
statistics and alerts. It is built with vanilla HTML, CSS, JavaScript and
the browser's Fetch API. The supplied OpenAPI contract (`http-monitor.yaml`)
is unchanged and is used by Prism to simulate the API.

No backend implementation, database, or monitoring worker is required.

## 1. Prerequisites

- Node.js 24.18 or later, with npm.
- Python 3 (to serve the frontend locally).
- A modern web browser, such as Chrome, Edge, or Firefox.

Clone the course repository and open a terminal in the project root (the
directory containing `package.json` and `http-monitor.yaml`). Install the
pinned development dependencies:

```bash
npm ci
```

Internet access is required for the initial installation. Prism and
Playwright are development and testing tools only; the frontend itself
does not depend on any UI framework or charting library.

## 2. Start the Mock API Server

In **Terminal 1**, from the project root, run:

```bash
npm run mock
```

This runs the equivalent Prism command using the supplied OpenAPI file:

```bash
npx @stoplight/prism-cli mock http-monitor.yaml
```

The mock API is available at:

**http://localhost:4010**

Wait until Prism reports that it is listening. Keep this terminal running.

## 3. Run the Frontend Locally

Open **Terminal 2**, in the same project root, and run:

```bash
python -m http.server 8000 --directory src
```

If necessary, use `python3` on macOS/Linux or `py` on Windows instead of
`python`.

Open [http://localhost:8000](http://localhost:8000) in your browser.

| Service | Address |
| --- | --- |
| Frontend | http://localhost:8000 |
| Prism Mock API | http://localhost:4010 |

Keep both terminals running during evaluation. Do not open the HTML file
directly using a `file://` URL. To stop either server, press Ctrl+C in its
terminal.

## 4. Configure the API Server Address

The API base address is defined in one place: `src/js/config.js`.

```javascript
window.APP_CONFIG = {
  BASE_URL: 'http://localhost:4010',
  DATE_FORMAT: 'YYYY-MM-DD'
};
```

If the API runs on a different host or port, change only `BASE_URL` to
the new address and reload the frontend. For example, a future backend
could use `http://localhost:8080`. The API must implement the same OpenAPI
contract and allow cross-origin requests from the frontend origin, including
the Authorization and Content-Type headers, when necessary.

Daily statistics use the date format `YYYY-MM-DD` and the UTC day defined
by the API contract.

## 5. Evaluation Guide

Once both servers are running, the teaching assistants can verify the
following features directly in the browser:

| Feature | How to verify |
| --- | --- |
| Registration | Open the registration form. Enter `demo_user` and `example-password`, confirm the password, and submit. |
| Login | Use the same example credentials. The frontend stores the returned token and sends it as a Bearer token on protected requests. |
| URL list | Inspect the monitored URLs and their status indicators. Refresh the list to fetch it again from the API. |
| Add a URL | Enter `https://www.example.org`, a monitoring interval of 30 seconds, and an error threshold of 3. Submit the form and inspect the API response. |
| Edit a URL | Open the edit dialog for an existing URL, change its interval or error threshold, and save. The URL itself is not editable. |
| Daily statistics | Select an existing URL and the date `2026-12-05`. Request statistics and inspect the total, successful and failed checks, and CSS charts. |
| Alerts | Select an existing URL and fetch its alerts. Inspect the creation time, error count and threshold. |
| Validation | Try an invalid URL, an interval outside 30–300 seconds, or a threshold outside 0–100. Invalid input should be rejected before submission. |
| Responsive interface | Resize the browser or use its mobile device emulator. Switch between light and dark themes. |
| Logout | Sign out and confirm that the login screen is displayed and the session is cleared. |

### Mock Server Behavior

Prism returns responses based on the examples in the supplied OpenAPI
contract. It does not persist registered users, newly created URLs, edited
settings, or real monitoring results.

Therefore, a successful POST or PATCH request may not change the next
GET response. The frontend displays the actual mutation response separately
from the server-provided list. A fixed example may also contain a date or
URL ID different from the selected value; the interface identifies such
mismatches. No monitoring records are fabricated by the frontend.

The real monitoring process, error counting and alert generation belong
to the backend and are outside the scope of this assignment.

## 6. Project Structure

```text
http-monitor-frontend/
├── README.md
├── http-monitor.yaml       # Original OpenAPI contract
├── package.json            # Development dependencies and scripts
├── package-lock.json       # Pinned dependency versions
├── .gitignore
├── src/
│   ├── index.html          # Forms and dashboard markup
│   ├── css/
│   │   └── styles.css      # Layout, themes and CSS charts
│   └── js/
│       ├── config.js       # API base URL and date format
│       ├── api.js          # Fetch requests, tokens and API errors
│       ├── app.js          # Application state and UI behavior
│       ├── validation.js   # Input validation
│       └── appearance.js   # Theme and navigation controls
└── tests/
    ├── run-tests.js        # Unit tests
    └── browser-test.js     # Browser and API integration tests
```

## 7. Optional Automated Tests

Run the unit tests from the project root:

```bash
npm test
```

To run the browser integration tests, keep Prism on port 4010 and the
frontend server on port 8000. In a third terminal, run:

```bash
npx playwright install chromium
npm run test:browser
```

The verified submission passed all 48 unit tests and the browser integration
suite. See [TEST-REPORT.md](TEST-REPORT.md) for the test environment,
results, and distinction between actual Prism requests and controlled test
fixtures.

### Troubleshooting

- **Connection error:** Confirm that Prism is running and that `BASE_URL`
  points to the correct API address.
- **Node.js compatibility error:** Check `node --version`; use Node.js
  24.18 or later with the pinned dependencies.
- **Port already in use:** Stop the conflicting process, or use another
  port and update the browser URL or API configuration accordingly.
  The automated browser tests expect the default ports.

## Writer
Noria Qasimi

## 8. AI Assistance Disclosure
was used to review the implementation against the assignment, improve
code formatting and comments,and improving wording . 


