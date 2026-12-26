let tasks = [];
let users = [];
let editingId = null;
let nextTaskId = 1;
let isLoaded = false;


const tasksContainer = document.getElementById("tasks");
const message = document.getElementById("message");
const storageMessage = document.getElementById("storage-message");
const searchInput = document.getElementById("search");
const userFilter = document.getElementById("user-filter");
const statusFilter = document.getElementById("status-filter");
const resetButton = document.getElementById("reset-filters");
const addButton = document.getElementById("add-task");
const resultCount = document.getElementById("result-count");
const totalCount = document.getElementById("total");
const completedCount = document.getElementById("completed");
const pendingCount = document.getElementById("pending");

const modal = document.getElementById("task-modal");
const modalTitle = document.getElementById("modal-title");
const taskForm = document.getElementById("task-form");
const titleInput = document.getElementById("task-title");
const userSelect = document.getElementById("task-user");
const formError = document.getElementById("form-error");

const TASKS_URL = "https://jsonplaceholder.typicode.com/todos";
const USERS_URL = "https://jsonplaceholder.typicode.com/users";
const TASKS_KEY = "task-dashboard-tasks";
const USERS_KEY = "task-dashboard-users";
const ID_KEY = "task-dashboard-next-id";


async function fetchData(url) {
    const response = await fetch(url);

    
    if (!response.ok) {
        throw new Error("API request failed: " + response.status);
    }

    return await response.json();
}


function readStorage(key) {
    try {
        const data = localStorage.getItem(key);
        return data === null ? null : JSON.parse(data);
    } catch (error) {
        console.error("Storage read failed:", error);
        return null;
    }
}

function saveData() {
    try {
        localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        localStorage.setItem(ID_KEY, JSON.stringify(nextTaskId));
        storageMessage.hidden = true;
    } catch (error) {
        console.error("Storage write failed:", error);
        storageMessage.textContent =
            "Changes are available for this session but could not be saved locally.";
        storageMessage.hidden = false;
    }
}

function showMessage(text, isError = false) {
    message.textContent = text;
    message.hidden = text === "";
    message.classList.toggle("error", isError);
}

async function loadData() {
    showMessage("Loading tasks...");
    try {
        const savedTasks = readStorage(TASKS_KEY);
        const savedUsers = readStorage(USERS_KEY);

        
        const [taskData, userData] = await Promise.all([
            Array.isArray(savedTasks) ? savedTasks : fetchData(TASKS_URL),
            Array.isArray(savedUsers) ? savedUsers : fetchData(USERS_URL)
        ]);

        if (!Array.isArray(taskData) || !Array.isArray(userData)) {
            throw new Error("Invalid API response");
        }

        tasks = taskData;
        users = userData;
        const storedNextId = readStorage(ID_KEY);
        const maxId = tasks.reduce((max, task) => Math.max(max, task.id), 0);
        nextTaskId = Math.max(maxId + 1,
            Number.isSafeInteger(storedNextId) ? storedNextId : 1);

        loadUserOptions();
        saveData();
        isLoaded = true;
        refreshDashboard();
        addButton.disabled = false;
    } catch (error) {
        showMessage("Tasks could not be loaded. Check your connection and refresh.", true);
        console.error(error);
    }
}

function loadUserOptions() {
    userFilter.replaceChildren(new Option("All users", "all"));
    userSelect.replaceChildren(new Option("Choose a user", ""));
    users.forEach(user => {
        userFilter.append(new Option(user.name, user.id));
        userSelect.append(new Option(user.name, user.id));
    });
}

function getUserName(userId) {
    const user = users.find(user => user.id === userId);
    return user ? user.name : "Unknown user";
}


function getFilteredTasks() {
    const search = searchInput.value.trim().toLowerCase();
    const selectedUser = userFilter.value;
    const selectedStatus = statusFilter.value;

    return tasks.filter(task => {
        const matchesSearch = task.title.toLowerCase().includes(search);
        const matchesUser = selectedUser === "all" ||
            task.userId === Number(selectedUser);
        const matchesStatus = selectedStatus === "all" ||
            (selectedStatus === "completed" && task.completed) ||
            (selectedStatus === "pending" && !task.completed);

        return matchesSearch && matchesUser && matchesStatus;
    });
}


function renderTasks() {
    if (!isLoaded) return;
    const visibleTasks = getFilteredTasks();
    tasksContainer.replaceChildren();
    resultCount.textContent = visibleTasks.length + " tasks";

    showMessage(visibleTasks.length === 0 ? "No Tasks Found" : "");

    
    const fragment = document.createDocumentFragment();

    visibleTasks.forEach(task => {
        const row = document.createElement("tr");

        const checkboxCell = document.createElement("td");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = task.completed;
        checkbox.setAttribute("aria-label", "Mark " + task.title + " as completed");
        checkbox.addEventListener("change", () => {
            changeStatus(task.id, checkbox.checked);
        });
        checkboxCell.append(checkbox);

        const titleCell = document.createElement("td");
        titleCell.classList.add("task-title");
        titleCell.textContent = task.title;
        titleCell.classList.toggle("completed", task.completed);

        const userCell = document.createElement("td");
        userCell.className = "user-name";
        userCell.textContent = getUserName(task.userId);

        const statusCell = document.createElement("td");
        const status = document.createElement("span");
        status.className = task.completed ? "status completed" : "status pending";
        status.textContent = task.completed ? "Completed" : "Pending";
        statusCell.append(status);

        const actionCell = document.createElement("td");
        const actions = document.createElement("div");
        actions.className = "actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "action-button";
        editButton.textContent = "Edit";
        editButton.setAttribute("aria-label", "Edit " + task.title);
        editButton.addEventListener("click", () => openModal(task.id));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "action-button delete-button";
        deleteButton.textContent = "Delete";
        deleteButton.setAttribute("aria-label", "Delete " + task.title);
        deleteButton.addEventListener("click", () => deleteTask(task.id));

        actions.append(editButton, deleteButton);
        actionCell.append(actions);

        row.append(checkboxCell, titleCell, userCell, statusCell, actionCell);
        fragment.append(row);
    });

    tasksContainer.append(fragment);
}


function updateStatistics() {
    const completed = tasks.filter(task => task.completed).length;

    totalCount.textContent = tasks.length;
    completedCount.textContent = completed;
    pendingCount.textContent = tasks.length - completed;
}

function refreshDashboard() {
    renderTasks();
    updateStatistics();
}


function commitChanges() {
    saveData();
    refreshDashboard();
}


function openModal(id = null) {
    editingId = id;
    taskForm.reset();
    formError.hidden = true;

    if (id === null) {
        modalTitle.textContent = "Add New Task";
    } else {
        const task = tasks.find(task => task.id === id);
        if (!task) return;
        modalTitle.textContent = "Edit Task";
        titleInput.value = task.title;
        userSelect.value = String(task.userId);
    }

    modal.showModal();
    titleInput.focus();
}

function closeModal() {
    modal.close();
    editingId = null;
}

function showFormError(text) {
    formError.textContent = text;
    formError.hidden = false;
}

function saveTask(event) {
    event.preventDefault(); 
    formError.hidden = true;

    const title = titleInput.value.trim();
    const userId = Number(userSelect.value);

    if (title.length < 3) {
        showFormError("Task title must be at least 3 characters.");
        titleInput.focus();
        return;
    }

    if (!userSelect.value || !users.some(user => user.id === userId)) {
        showFormError("Please select a user.");
        userSelect.focus();
        return;
    }

    if (editingId === null) {
       
        tasks.push({ id: nextTaskId++, title, userId, completed: false });
    } else {
        
        const task = tasks.find(task => task.id === editingId);
        if (!task) return;
        task.title = title;
        task.userId = userId;
    }

    closeModal();
    commitChanges();
}


function changeStatus(id, isCompleted) {
    const task = tasks.find(task => task.id === id);
    if (!task) return;

    task.completed = isCompleted;
    commitChanges();
}


function deleteTask(id) {
    if (!window.confirm("Are you sure you want to delete this task?")) {
        return;
    }

    tasks = tasks.filter(task => task.id !== id);
    commitChanges();
}


searchInput.addEventListener("input", renderTasks);
userFilter.addEventListener("change", renderTasks);
statusFilter.addEventListener("change", renderTasks);

resetButton.addEventListener("click", () => {
    searchInput.value = "";
    userFilter.value = "all";
    statusFilter.value = "all";
    renderTasks();
});

addButton.addEventListener("click", () => openModal());
taskForm.addEventListener("submit", saveTask);
document.getElementById("cancel-modal").addEventListener("click", closeModal);
document.getElementById("close-modal").addEventListener("click", closeModal);
modal.addEventListener("close", () => { editingId = null; });


loadData();
