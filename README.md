# HTTP Monitor — Frontend Dashboard (Assignment 3, Internet Engineering)

The user interface (dashboard) for the HTTP Monitoring System, implemented using **vanilla HTML, CSS, and JavaScript** (without any libraries or frameworks), with asynchronous communication through the **Fetch API**, following the shared API specification defined in `http-monitor.yaml` (OpenAPI 3.0.3).

## Features

| Section | Implementation |
|---|---|
| User Registration | `POST /users` with input validation. Displays the returned username and ID, with an appropriate message for duplicate usernames (409). |
| Login / Logout | `POST /login`. The authentication token is stored and sent using the `Authorization: Bearer <token>` header. On logout or a 401 response, the token is cleared and the user is redirected to the login form. |
| URL List | `GET /urls`: Displays the URL, status (`pending`/`up`/`down`), monitoring interval, threshold, last check time and status code, and consecutive failures. Displays "Not checked yet" for URLs that have not been checked. Includes a button to refresh the list. |
| Add URL | `POST /urls` with form validation. Displays the server response and an appropriate message when the 20-URL limit is reached (`url_limit_reached`). |
| Edit URL | `PATCH /urls/{id}`. Only the monitoring interval and threshold can be modified; the URL itself cannot be changed. Only modified fields are sent to the server. |
| Daily Statistics | `GET /urls/{id}/statistics?date=...` with URL and date selection (UTC day). Displays total, successful, and failed checks, along with a **CSS-based bar chart**. Handles cases where no data is available. |
| Alerts | `GET /urls/{id}/alerts`: Displays the creation time, number of failures, and the threshold at the time of creation. Shows an appropriate message when no alerts are available. |
| UI States | Displays loading indicators, server response errors (400/404/409/500, etc.), and network errors with Persian messages. |
| Appearance | Right-to-left layout, responsive design for mobile and desktop, and visually distinct monitoring statuses using colors and text labels. |

## Prerequisites

- **Node.js version 24.18 or higher** to run Prism (older versions may stop with an `ESM_REQUIRE_ERR` error).
- A simple local web server to serve the `src` directory (for example, `python3 -m http.server`).

## 1. Starting the Mock Server (Prism)

Open a terminal in the project root directory (the directory containing `http-monitor.yaml`) and run:

```bash
npx @stoplight/prism-cli mock http-monitor.yaml
```

Alternatively, run:

```bash
npm run mock
```

The server will be available at:

`http://localhost:4010`

Prism returns sample responses based on the API specification but does not persist changes. For example, after adding a URL, the URL list will still contain the sample data defined in the API specification.

## 2. Running the Frontend Using a Local Web Server

Open another terminal and run:

```bash
cd src
python3 -m http.server 5500
```

Then open the following address in your browser:

`http://localhost:5500`

Alternatively, you can use:

```bash
npx serve src
```

To log in, you can use any valid username (3 to 32 English characters, digits, or underscores) and a password between 8 and 64 characters.

Prism will return a sample authentication token.

## 3. Configuring the Server URL

The base server URL is configured in **`src/js/config.js`**, using the `BASE_URL` setting.

The default value is:

```javascript
http://localhost:4010
```

For the actual backend service in the next assignment, simply change it to:

```javascript
http://localhost:8080
```

No changes to the frontend application logic are required.

For quick testing, the server URL can also be provided through a URL query parameter:

```text
http://localhost:5500/?api=http://localhost:8080
```

### Important Note About Login in Mock Server Mode

Prism does not store data and returns a sample token for any username and password. According to the assignment requirements, persistent registration is not necessary.

Therefore, handling cases such as an unregistered user or an incorrect password is the responsibility of the actual backend server. In this assignment, the frontend simply displays the server's 401 response.

The same behavior will work with the actual backend in the next assignment without requiring any changes to the frontend code.

### Date Display

All timestamps are displayed using the full Gregorian date and UTC time.

For example:

```text
2026-12-05 12:02:30 UTC
```

This is consistent with the UTC-based daily statistics.

Hovering the mouse over a date displays its equivalent Persian (Jalali) date.

### Important Note About Date Format

The assignment description specifies the `DD-MM-YYYY` date format. However, the `http-monitor.yaml` API specification defines the `date` parameter using `format: date`, which follows the `YYYY-MM-DD` format.

The mock server also rejects the `DD-MM-YYYY` format with a 400 response.

Therefore, the application's default date format is:

```text
YYYY-MM-DD
```

If necessary, only the `DATE_FORMAT` value in `config.js` can be changed to:

```javascript
'DD-MM-YYYY'
```

## Running the Tests

Run the following command from the project root directory:

```bash
npm test
```

The unit tests cover application logic, including:

- Input validation
- Authorization headers
- Error mapping
- Request bodies and API endpoints
- Token expiration

The tests run using Node.js and do not require a browser or a running server.

## Project Structure

```text
http-monitor-frontend/
├── http-monitor.yaml        # Shared OpenAPI specification for Assignments 3 and 4
├── package.json
├── README.md
├── src/
│   ├── index.html           # Login/registration forms, dashboard, and edit modal
│   ├── css/
│   │   └── styles.css       # RTL and responsive styles
│   └── js/
│       ├── config.js        # Server URL and date format configuration
│       ├── validation.js    # API-compliant input validation (testable)
│       ├── api.js           # Fetch API layer, token management, and error mapping
│       └── app.js           # Frontend application logic and event handling
└── tests/
    └── run-tests.js         # Unit tests
```
## Writer
Noria Qasimi

## Use of AI Tools

>I used AI for brainstorming ideas, clarifying some syntax, and improving wording and sentence structure.
