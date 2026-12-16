const STORAGE_KEY = "daymark.tasks";

// A shortcut so we don't repeat document.getElementById everywhere
const byId = (id) => document.getElementById(id);

const taskList = byId("taskList");
const dialog = byId("dialog");
const taskForm = byId("taskForm");
const titleInput = byId("title");
const searchInput = byId("search");

// State: the data that decides what is on screen
let tasks = loadTasks();
let statusFilter = "all";
let categoryFilter = "all";
let editingId = null; // null means we are adding a new task
let toastTimer;

/* ---------- Storage ---------- */
function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    // Ignore anything that doesn't look like a task
    return saved.filter((task) => task && typeof task.title === "string");
  } catch {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    notify("Could not save. Browser storage may be blocked or full.");
  }
}

// Every change goes through here: save, redraw, then tell the user
function commit(message) {
  render();
  if (message) notify(message);
  saveTasks();
}

/* ---------- Display ---------- */
function notify(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text; // textContent never runs user input as HTML
  return element;
}

function createActionButton(label, action, task) {
  const button = createElement("button", "btn", label);
  button.dataset.action = action;
  button.setAttribute("aria-label", `${label} ${task.title}`);
  return button;
}

function createTaskItem(task) {
  const item = createElement("li", task.completed ? "task done" : "task");
  item.dataset.id = task.id;

  const checkbox = createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `Mark ${task.title} as completed`);

  const body = createElement("div", "task-body");
  body.append(createElement("h3", "", task.title));
  if (task.description) body.append(createElement("p", "", task.description));
  body.append(createElement("span", "tag", task.category));

  const actions = createElement("div", "task-actions");
  const deleteButton = createActionButton("Delete", "delete", task);
  deleteButton.classList.add("danger");
  actions.append(createActionButton("Edit", "edit", task), deleteButton);

  item.append(checkbox, body, actions);
  return item;
}

function getVisibleTasks() {
  const query = searchInput.value.trim().toLowerCase();
  return tasks.filter((task) => {
    const matchesStatus =
      statusFilter === "all" || task.completed === (statusFilter === "completed");
    const matchesCategory =
      categoryFilter === "all" || task.category === categoryFilter;
    return matchesStatus && matchesCategory && task.title.toLowerCase().includes(query);
  });
}

function updateStats() {
  const total = tasks.length;
  const done = tasks.filter((task) => task.completed).length;
  const percent = total ? Math.round((done / total) * 100) : 0;

  byId("total").textContent = total;
  byId("done").textContent = done;
  byId("pending").textContent = total - done;
  byId("percent").textContent = `${percent}%`;
  byId("bar").value = percent;
  byId("clearBtn").disabled = done === 0;
}

function render() {
  const visible = getVisibleTasks();
  taskList.replaceChildren(...visible.map(createTaskItem));

  const empty = byId("empty");
  empty.hidden = visible.length > 0;
  empty.textContent = tasks.length
    ? "No tasks match. Try another filter or search."
    : "Your day is clear. Select “Add task” to plan something.";

  updateStats();
}

/* ---------- Actions ---------- */
function openForm(task) {
  taskForm.reset();
  titleInput.setCustomValidity("");
  editingId = task ? task.id : null;
  byId("dialogTitle").textContent = task ? "Edit task" : "Add task";
  if (task) {
    titleInput.value = task.title;
    byId("description").value = task.description;
    byId("category").value = task.category;
  }
  dialog.showModal();
}

function handleSubmit(event) {
  event.preventDefault(); // stop the page from reloading
  const title = titleInput.value.trim();
  if (!title) {
    titleInput.setCustomValidity("Please enter a title.");
    titleInput.reportValidity();
    return;
  }

  const details = {
    title,
    description: byId("description").value.trim(),
    category: byId("category").value,
  };

  if (editingId) {
    Object.assign(tasks.find((task) => task.id === editingId), details);
  } else {
    tasks.unshift({ id: Date.now().toString(), completed: false, ...details });
  }

  dialog.close();
  commit(editingId ? "Task updated" : "Task added");
}

// One listener handles the buttons and checkboxes of every task
function handleListClick(event) {
  const item = event.target.closest(".task");
  if (!item) return;
  const task = tasks.find((t) => t.id === item.dataset.id);

  if (event.target.matches('input[type="checkbox"]')) {
    task.completed = event.target.checked;
    commit(task.completed ? "Task completed" : "Task marked active");
    // Keep keyboard users on the same checkbox after redrawing
    taskList.querySelector(`[data-id="${task.id}"] input`)?.focus();
  } else if (event.target.dataset.action === "edit") {
    openForm(task);
  } else if (event.target.dataset.action === "delete") {
    if (!confirm(`Delete "${task.title}"?`)) return;
    tasks = tasks.filter((t) => t.id !== task.id);
    commit("Task deleted");
  }
}

function clearCompleted() {
  if (!confirm("Delete all completed tasks?")) return;
  tasks = tasks.filter((task) => !task.completed);
  commit("Completed tasks cleared");
}

function handleFilterClick(event) {
  const button = event.target.closest(".nav-btn");
  if (!button) return;
  const type = button.dataset.status ? "status" : "category";

  if (type === "status") statusFilter = button.dataset.status;
  else categoryFilter = button.dataset.category;

  document.querySelectorAll(`[data-${type}]`).forEach((b) => {
    b.classList.toggle("active", b === button);
  });
  render();
}

/* ---------- Start the app ---------- */
byId("addBtn").addEventListener("click", () => openForm());
byId("cancelBtn").addEventListener("click", () => dialog.close());
byId("clearBtn").addEventListener("click", clearCompleted);
taskForm.addEventListener("submit", handleSubmit);
titleInput.addEventListener("input", () => titleInput.setCustomValidity(""));
searchInput.addEventListener("input", render);
taskList.addEventListener("click", handleListClick);
document.querySelector("nav").addEventListener("click", handleFilterClick);

byId("today").textContent = new Date().toLocaleDateString(undefined, {
  weekday: "long", year: "numeric", month: "long", day: "numeric",
});
render();
