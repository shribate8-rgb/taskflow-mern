# TaskFlow MERN

TaskFlow is a full-stack task management application for organizing tasks, categories, and projects. Tasks support status, priority, due dates, optional category/project associations, search, and filters. Task reminders are saved with each task; browser notification delivery is opt-in and best-effort while the application page is visible.

## Features

- Create, view, edit, and delete tasks.
- Search tasks by title and combine search with status, priority, category, and project filters.
- View all tasks from the dedicated **My Tasks** page; dashboard statistics use the unfiltered task collection.
- Create, list, edit, and delete categories. Deleting a category clears its task references without deleting tasks.
- Create, list, view, edit, and delete projects. A project referenced by tasks cannot be deleted: the API returns HTTP 409 and leaves the tasks and associations unchanged.
- Optionally associate a task with a category and/or project, or leave either association unset.
- Set an optional reminder date/time and enabled state on a task.
- See loading, empty, and API error states in the interface.

## Technology stack

- **MongoDB** with **Mongoose**
- **Node.js** and **Express**
- **React** and **Vite**
- **Jest** and **Supertest** for backend API tests
- **Oxlint** for client linting

## Application structure

```text
client/
  src/
    api/          Shared fetch helper and task/category/project API modules
    components/   Task, category, and project UI
    App.jsx      Page-state navigation, filters, and dashboard
server/
  config/        MongoDB connection
  controllers/   Task, category, and project request handling
  models/        Mongoose Task, Category, and Project schemas
  routes/        Express API routes
  tests/         Jest/Supertest API tests
```

The React client uses page-state navigation rather than React Router. It calls the Express API through shared fetch helpers. The API validates requests in controllers and reads/writes MongoDB through Mongoose models.

## Prerequisites

- Node.js and npm
- A reachable MongoDB database, either local or hosted

There is no root-level npm script. Install and run the server and client separately.

## Setup and run

1. Install dependencies:

   ```sh
   npm install --prefix server
   npm install --prefix client
   ```

2. Copy `server/.env.example` to `server/.env` and set the values for your environment. Copy `client/.env.example` to `client/.env` if the API is not at its example URL. Example variable names and placeholder values:

   `server/.env`:

   ```dotenv
   PORT=5000
   MONGO_URI=<your MongoDB connection URI>
   CLIENT_URL=http://localhost:5173
   ```

   `client/.env`:

   ```dotenv
   VITE_API_URL=http://localhost:5000/api
   ```

   Replace placeholders with values for your own environment. Do not put credentials, real connection strings, or other secrets in this README or commit `.env` files. The root `.gitignore` excludes `.env` files and allows `.env.example` templates to be tracked.

3. Make sure MongoDB is available, then start the backend and frontend in separate terminals:

   ```sh
   npm start --prefix server
   ```

   ```sh
   npm run dev --prefix client
   ```

The development server's local URL is printed by Vite. The API exposes `GET /api/health` for a basic health response.

## Data workflows

### Tasks

Tasks have a required title, description, priority, status, optional due date, optional category/project associations, and optional reminder settings. Existing tasks without category, project, or reminder values are supported by the schema defaults.

### Categories

Categories have a required, trimmed, unique name of up to 50 characters. If a category is deleted, the server unsets that category reference on its tasks; it does not delete the tasks.

### Projects

Projects have a required, trimmed, unique name of up to 100 characters. Project deletion is refused with HTTP 409 while any task references the project. Reassign or clear those task associations before retrying deletion.

### Reminders

The reminder controls are part of the task create/edit form. They save a reminder date/time and an enabled/disabled value on the Task document; task details show the saved setting. There is no separate Reminder model, controller, route, message field, task picker, or reminder-specific CRUD API.

Browser notifications require the user to grant permission using the client control. While permission is granted, the visible page polls the task API periodically and checks for due reminders. Delivery is best-effort and may be delayed or missed. **There is no server-side scheduler, service worker, or push-notification system; reminders are not delivered when the application page is closed or not visible.** Saving reminder settings does not guarantee notification delivery.

## API overview

All endpoints are mounted under `/api`.

| Resource | Endpoints |
|---|---|
| Health | `GET /health` |
| Tasks | `GET /tasks`, `POST /tasks`, `PUT /tasks/:id`, `DELETE /tasks/:id` |
| Categories | `GET /categories`, `POST /categories`, `PUT /categories/:id`, `DELETE /categories/:id` |
| Projects | `GET /projects`, `POST /projects`, `GET /projects/:id`, `PUT /projects/:id`, `DELETE /projects/:id` |

Task listing accepts optional `search`, `status`, `priority`, `category`, and `project` query parameters. These filters can be combined. Task create/update requests carry category, project, and reminder values in the task body. Invalid category/project references and invalid reminder settings receive client error responses; a missing referenced category/project receives a not-found response. A project that is still associated with a task cannot be deleted (HTTP 409).

## Tests and verification

Run the available project checks:

```sh
npm test --prefix server
npm run build --prefix client
npm run lint --prefix client
```

The server Jest/Supertest tests use mocked models. They exercise API behavior but do not connect to a live MongoDB database. The client has no automated React component or end-to-end browser test suite.

The following results were recorded during the Code0-assisted feature work:

| Check | Recorded result |
|---|---|
| `npm test --prefix server` | Passed: 3 test suites, 53 tests |
| `git diff --name-only -- '*.js' \| ForEach-Object { node --check $_ }` | Passed |
| `npm run build --prefix client` | Passed: 2,252 modules transformed |
| `npm run lint --prefix client` | Passed with 7 `react(set-state-in-effect)` warnings |
| `git diff --check` | Passed |

The lint warnings remain unresolved. These recorded checks are not a claim of browser or end-to-end testing.

## AI Development Experience — Code0

Code0 assisted with implementation, integration, debugging, and API test coverage. The following activities are based on the source files and Code0 task/check records available for this project. UI behavior described as source-reviewed was not browser-tested.

### 1. Category Management and task association

- **Requirement:** Organize tasks by category while preserving tasks when a category is deleted.
- **Code0 assistance:** Assisted with Category CRUD endpoints, name validation and duplicate handling, the category management UI, and task association/cleanup behavior.
- **Files:** `server/models/Category.js`, `server/controllers/categoryController.js`, `server/routes/categoryRoutes.js`, `server/tests/categoryApi.test.js`, `client/src/components/CategoryManagement.jsx`, and `client/src/api/categories.js`.
- **Review and verification:** Category API tests cover CRUD, invalid names, duplicate names, invalid IDs, and task-reference cleanup. Category tests are included in the recorded server suite. UI automation is not available.
- **Outcome and limitation:** Categories can be managed in the app. Deleting a category clears its task references without deleting tasks.

### 2. Project Management API and task associations

- **Requirement:** Organize tasks by project, validate associations, and filter tasks by project.
- **Code0 assistance:** Assisted with Project CRUD endpoints and validation, optional Task project associations, combined filtering, and deletion protection.
- **Files:** `server/models/Project.js`, `server/controllers/projectController.js`, `server/routes/projectRoutes.js`, `server/models/Task.js`, `server/controllers/taskController.js`, `server/tests/projectApi.test.js`, and `server/tests/taskApi.test.js`.
- **Review and verification:** API tests cover CRUD, duplicate names, invalid IDs, task associations, combined filters, and deletion conflicts.
- **Outcome and limitation:** Project associations are optional. Deleting a referenced project returns HTTP 409 without deleting tasks or silently detaching associations. Tests use mocked models, not a live MongoDB database.

### 3. Project UI and task workflow integration

- **Requirement:** Manage projects and use them in task creation, editing, details, and filtering.
- **Code0 assistance:** Assisted with project API helpers and list/details/create/edit views, project selection and display in task flows, and project filtering composed with existing filters.
- **Files:** `client/src/api/projects.js`, `client/src/api/tasks.js`, `client/src/components/ProjectManagement.jsx`, `client/src/components/TaskForm.jsx`, `client/src/components/TaskCard.jsx`, `client/src/components/TaskDetails.jsx`, `client/src/App.jsx`, and `client/src/index.css`.
- **Review and verification:** Source inspection covered page-state navigation, task filters, API error handling, and dashboard statistics using the unfiltered task request. Recorded client builds and lint runs passed.
- **Outcome and limitation:** Project management and optional project assignment are integrated into task workflows. UI paths were source-inspected; no automated browser/component tests are available.

### 4. Reminder settings and browser notifications

- **Requirement:** Save reminder date/time and enabled state on tasks, validate them, and provide browser notifications where supported.
- **Code0 assistance:** Assisted with Task schema/API validation, reminder controls in task create/edit, reminder display in task details, and opt-in foreground browser notification checks.
- **Files:** `server/models/Task.js`, `server/controllers/taskController.js`, `server/tests/taskApi.test.js`, `client/src/components/TaskForm.jsx`, `client/src/components/TaskDetails.jsx`, `client/src/App.jsx`, and `client/src/index.css`.
- **Review and verification:** API tests cover defaults, valid create/update, invalid timestamps, missing/past times when enabled, invalid enabled-state values, and rejected updates preserving settings. Reminder notification behavior has not been interactively browser-tested.
- **Outcome and limitation:** Reminder settings are stored on each task. Browser notifications are permission-based, best-effort, and checked only while the page is visible. There is no server scheduler or push system, so no delivery is promised while the app is closed.

### 5. Automated testing, debugging, and regression verification

- **Requirement:** Verify API behavior and preserve task, category, and project functionality during integration.
- **Code0 assistance:** Assisted with Jest/Supertest tests and debugging test structure and model mocks, then ran the approved server and client checks.
- **Files:** `server/tests/taskApi.test.js`, `server/tests/categoryApi.test.js`, and `server/tests/projectApi.test.js`.
- **Review and verification:** The recorded final server run passed 3 suites and 53 tests. The JavaScript syntax check, client build, lint, and diff check also passed, with the 7 lint warnings noted above.
- **Outcome and limitation:** Backend API workflows have automated regression coverage. Tests use model mocks; there is no live database integration suite or automated browser/E2E suite.

### Reflection

Using Code0 helped me work through backend APIs, React components, task associations, reminder behavior, and regression testing in a structured workflow. Reviewing the source code, examining test results, and identifying limitations helped me understand the importance of validating AI-assisted implementation rather than relying on generated code alone.


## Screenshots

### Dashboard
![TaskFlow Dashboard](screenshots/dashboard.png)

### My Tasks
![Task List](screenshots/my-tasks.png)

### Category Management
![Category Management](screenshots/categories.png)

### Project Management
![Project Management](screenshots/projects.png)

### Task Details and Reminders
![Task Details and Reminders](screenshots/task-details.png)

