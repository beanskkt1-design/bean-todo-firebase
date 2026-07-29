import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  set,
  update,
  remove,
  onValue,
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyADU6QnlQdCp-_tBtlj3mmTKJwKJqw-mxA",
  authDomain: "bean-todo-backend.firebaseapp.com",
  databaseURL: "https://bean-todo-backend-default-rtdb.firebaseio.com",
  projectId: "bean-todo-backend",
  storageBucket: "bean-todo-backend.firebasestorage.app",
  messagingSenderId: "625317116643",
  appId: "1:625317116643:web:b80d457443e29b1a1ae3d6",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const todosRef = ref(db, "todos");

const form = document.getElementById("todo-form");
const input = document.getElementById("todo-input");
const listEl = document.getElementById("todo-list");
const countEl = document.getElementById("todo-count");
const emptyEl = document.getElementById("empty-state");

/** @type {{ id: string, text: string, done: boolean, createdAt: number }[]} */
let todos = [];
let editingId = null;

onValue(
  todosRef,
  (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      todos = [];
    } else {
      todos = Object.entries(data)
        .map(([id, value]) => ({
          id,
          text: value?.text ?? "",
          done: Boolean(value?.done),
          createdAt: value?.createdAt ?? 0,
        }))
        .sort((a, b) => b.createdAt - a.createdAt);
    }
    render();
  },
  (error) => {
    console.error("Realtime Database 구독 오류:", error);
    emptyEl.textContent = "Firebase 연결에 실패했습니다. 콘솔을 확인하세요.";
    emptyEl.classList.add("is-visible");
  }
);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;

  input.value = "";
  editingId = null;

  try {
    const newTodoRef = push(todosRef);
    await set(newTodoRef, {
      text,
      done: false,
      createdAt: Date.now(),
    });
  } catch (error) {
    console.error("추가 실패:", error);
  }

  input.focus();
});

listEl.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const item = target.closest(".todo-item");
  if (!item) return;
  const id = item.dataset.id;
  if (!id) return;

  if (target.matches("[data-action='edit']")) {
    editingId = id;
    render();
    return;
  }

  if (target.matches("[data-action='delete']")) {
    if (editingId === id) editingId = null;
    try {
      await remove(ref(db, `todos/${id}`));
    } catch (error) {
      console.error("삭제 실패:", error);
    }
    return;
  }

  if (target.matches("[data-action='save']")) {
    const editInput = item.querySelector(".todo-edit-input");
    if (!(editInput instanceof HTMLInputElement)) return;
    const text = editInput.value.trim();
    if (!text) return;
    editingId = null;
    try {
      await update(ref(db, `todos/${id}`), { text });
    } catch (error) {
      console.error("수정 실패:", error);
    }
    return;
  }

  if (target.matches("[data-action='cancel']")) {
    editingId = null;
    render();
  }
});

listEl.addEventListener("change", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  if (!target.matches(".todo-check")) return;

  const item = target.closest(".todo-item");
  if (!item?.dataset.id) return;

  try {
    await update(ref(db, `todos/${item.dataset.id}`), {
      done: target.checked,
    });
  } catch (error) {
    console.error("완료 상태 변경 실패:", error);
  }
});

listEl.addEventListener("keydown", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  if (!target.matches(".todo-edit-input")) return;

  const item = target.closest(".todo-item");
  if (!item?.dataset.id) return;

  if (event.key === "Enter") {
    event.preventDefault();
    const text = target.value.trim();
    if (!text) return;
    editingId = null;
    try {
      await update(ref(db, `todos/${item.dataset.id}`), { text });
    } catch (error) {
      console.error("수정 실패:", error);
    }
  }

  if (event.key === "Escape") {
    editingId = null;
    render();
  }
});

function render() {
  countEl.textContent = `${todos.length}개`;
  emptyEl.classList.toggle("is-visible", todos.length === 0);
  if (todos.length === 0) {
    emptyEl.textContent = "아직 할일이 없습니다.";
  }
  listEl.innerHTML = "";

  for (const todo of todos) {
    const li = document.createElement("li");
    li.className = `todo-item${todo.done ? " is-done" : ""}${
      editingId === todo.id ? " is-editing" : ""
    }`;
    li.dataset.id = todo.id;

    if (editingId === todo.id) {
      li.innerHTML = `
        <input
          class="todo-edit-input"
          type="text"
          value="${escapeHtml(todo.text)}"
          maxlength="120"
          aria-label="할일 수정"
        />
        <div class="todo-actions">
          <button type="button" class="btn btn-ghost" data-action="save">저장</button>
          <button type="button" class="btn btn-ghost" data-action="cancel">취소</button>
        </div>
      `;
    } else {
      li.innerHTML = `
        <input
          class="todo-check"
          type="checkbox"
          ${todo.done ? "checked" : ""}
          aria-label="완료 표시"
        />
        <p class="todo-text">${escapeHtml(todo.text)}</p>
        <div class="todo-actions">
          <button type="button" class="btn btn-ghost" data-action="edit">수정</button>
          <button type="button" class="btn btn-danger" data-action="delete">삭제</button>
        </div>
      `;
    }

    listEl.appendChild(li);
  }

  if (editingId) {
    const editInput = listEl.querySelector(".todo-edit-input");
    if (editInput instanceof HTMLInputElement) {
      editInput.focus();
      editInput.select();
    }
  }
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
