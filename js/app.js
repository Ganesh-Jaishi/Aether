/**
 * Aether App Controller & UI Binder
 * Handles the state, LocalStorage syncing, auto-lock timers, and interactive views.
 */

// Application State
let state = {
  vaultSetup: false,
  vaultLocked: true,
  vaultKey: null, // derived CryptoKey, kept in memory only
  passphrase: "", // temporarily kept in memory while unlocked
  notes: [], // decrypted notes when unlocked
  tasks: [],
  trips: [],
  activeTripId: null,
  chatHistory: [
    { sender: "agent", text: "### Welcome to Aether Concierge\nI'm your local assistant. Select a quick template or type below to schedule activities, create travel itineraries, or encrypt notes." }
  ],
  pendingChatAction: null // holds action context from assistant
};

// Auto-lock timer reference
let autoLockTimeoutId = null;

// DOM Elements
const elements = {
  // Navigation / Sidebars
  navItems: document.querySelectorAll('.nav-item'),
  tabPanes: document.querySelectorAll('.tab-pane'),
  vaultStatusBadge: document.getElementById('vault-status-indicator'),
  lockVaultBtn: document.getElementById('lock-vault-btn'),
  backupBtn: document.getElementById('backup-btn'),
  restoreBtn: document.getElementById('restore-btn'),
  restoreFileInput: document.getElementById('restore-file-input'),

  // Toast Container
  toastContainer: document.getElementById('toast-container'),

  // Vault Unlock Overlay
  vaultAuthModal: document.getElementById('vault-auth-modal'),
  authTitle: document.getElementById('auth-title'),
  authDescription: document.getElementById('auth-description'),
  authForm: document.getElementById('auth-form'),
  masterPassphraseInput: document.getElementById('master-passphrase'),
  toggleAuthPwdBtn: document.getElementById('toggle-auth-pwd'),
  authSubmitBtn: document.getElementById('auth-submit-btn'),
  autoLockTimerSelect: document.getElementById('auto-lock-timer'),

  // Vault Notes Panel
  vaultNotesList: document.getElementById('vault-notes-list'),
  addVaultItemBtn: document.getElementById('add-vault-item-btn'),
  vaultItemModal: document.getElementById('vault-item-modal'),
  vaultItemForm: document.getElementById('vault-item-form'),
  vaultNoteTitleInput: document.getElementById('vault-note-title'),
  vaultNoteCategorySelect: document.getElementById('vault-note-category'),
  vaultNoteContentInput: document.getElementById('vault-note-content'),
  closeVaultModalBtn: document.getElementById('close-vault-modal-btn'),

  // Daily Planner Panel
  plannerProgressCircle: document.getElementById('planner-progress-circle'),
  plannerProgressText: document.getElementById('planner-progress-text'),
  plannerProgressRatio: document.getElementById('planner-progress-ratio'),
  plannerAddForm: document.getElementById('planner-add-form'),
  taskNameInput: document.getElementById('task-name'),
  taskTimeInput: document.getElementById('task-time'),
  taskCategorySelect: document.getElementById('task-category'),
  timelineList: document.getElementById('timeline-list'),
  clearCompletedTasksBtn: document.getElementById('clear-completed-tasks'),

  // Travel Panel
  tripSelector: document.getElementById('trip-selector'),
  addTripBtn: document.getElementById('add-trip-btn'),
  tripModal: document.getElementById('trip-modal'),
  tripForm: document.getElementById('trip-form'),
  tripDestinationInput: document.getElementById('trip-destination'),
  tripStartDateInput: document.getElementById('trip-start-date'),
  tripEndDateInput: document.getElementById('trip-end-date'),
  closeTripModalBtn: document.getElementById('close-trip-modal-btn'),
  
  itineraryTimelineList: document.getElementById('itinerary-timeline-list'),
  itineraryTitle: document.getElementById('itinerary-title'),
  addItineraryItemBtn: document.getElementById('add-itinerary-item-btn'),
  itineraryItemModal: document.getElementById('itinerary-item-modal'),
  itineraryItemForm: document.getElementById('itinerary-item-form'),
  itineraryDescriptionInput: document.getElementById('itinerary-description'),
  itineraryTypeSelect: document.getElementById('itinerary-type'),
  itineraryDayInput: document.getElementById('itinerary-day'),
  itineraryTimeInput: document.getElementById('itinerary-time'),
  closeItineraryModalBtn: document.getElementById('close-itinerary-modal-btn'),

  packingAddForm: document.getElementById('packing-add-form'),
  packingItemNameInput: document.getElementById('packing-item-name'),
  packingProgressBar: document.getElementById('packing-progress-bar'),
  packingList: document.getElementById('packing-list'),

  // Chat Panel
  chatMessages: document.getElementById('chat-messages'),
  chatInputForm: document.getElementById('chat-input-form'),
  chatUserInput: document.getElementById('chat-user-input'),
  templateButtons: document.querySelectorAll('.template-btn'),
  chatSuggestedActionBox: document.getElementById('chat-suggested-action-box')
};

/* ==========================================================================
   Helper Utilities: Toasts & Timeouts
   ========================================================================== */

function showToast(message, type = "info") {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span> ${message}`;
  elements.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 4000);
}

// Resets the auto-lock activity timer
function resetAutoLockTimer() {
  if (state.vaultLocked) return;

  const duration = parseInt(elements.autoLockTimerSelect.value);
  if (duration === 0) {
    if (autoLockTimeoutId) clearTimeout(autoLockTimeoutId);
    return;
  }

  if (autoLockTimeoutId) clearTimeout(autoLockTimeoutId);
  autoLockTimeoutId = setTimeout(() => {
    lockVault();
    showToast("Vault auto-locked due to inactivity.", "info");
  }, duration);
}

/* ==========================================================================
   State Initialization & Local Storage Sync
   ========================================================================== */

function initApp() {
  // Load tasks
  const rawTasks = localStorage.getItem('aether_tasks');
  state.tasks = rawTasks ? JSON.parse(rawTasks) : [];

  // Load trips
  const rawTrips = localStorage.getItem('aether_trips');
  state.trips = rawTrips ? JSON.parse(rawTrips) : [];
  state.activeTripId = localStorage.getItem('aether_active_trip_id');
  if (state.trips.length > 0 && !state.activeTripId) {
    state.activeTripId = state.trips[0].id;
  }

  // Load Vault Setup State
  state.vaultSetup = localStorage.getItem('aether_vault_setup') === 'true';
  state.vaultLocked = true;

  updateVaultAuthUI();
  renderPlanner();
  renderTravel();
  renderChat();
  setupEventListeners();
}

// Update the lock overlay/auth interface based on whether vault setup is done
function updateVaultAuthUI() {
  if (state.vaultLocked) {
    elements.vaultAuthModal.style.display = 'flex';
    elements.vaultStatusBadge.className = 'vault-status-badge locked';
    elements.vaultStatusBadge.querySelector('.status-text').innerText = 'Vault Locked';
    elements.lockVaultBtn.disabled = true;

    if (state.vaultSetup) {
      elements.authTitle.innerText = "Unlock Secure Vault";
      elements.authDescription.innerText = "Enter your master passphrase to decrypt your sensitive notes locally.";
      elements.authSubmitBtn.innerText = "Unlock Vault";
    } else {
      elements.authTitle.innerText = "Setup Secure Vault";
      elements.authDescription.innerText = "Choose a strong master passphrase. This will encrypt your sensitive notes locally using PBKDF2 & AES-GCM.";
      elements.authSubmitBtn.innerText = "Initialize Vault";
    }
  } else {
    elements.vaultAuthModal.style.display = 'none';
    elements.vaultStatusBadge.className = 'vault-status-badge unlocked';
    elements.vaultStatusBadge.querySelector('.status-text').innerText = 'Vault Unlocked';
    elements.lockVaultBtn.disabled = false;
  }
}

/* ==========================================================================
   Vault Cryptography Handlers (Lock / Unlock / Add Note)
   ========================================================================== */

async function handleVaultAuth() {
  const passphrase = elements.masterPassphraseInput.value;
  if (!passphrase || passphrase.length < 4) {
    showToast("Passphrase must be at least 4 characters long.", "error");
    return;
  }

  if (!state.vaultSetup) {
    // Initial Setup
    try {
      // 1. Generate salt and test signature
      const verificationPayload = "AETHER_VERIFIED_SIGNATURE";
      const encrypted = await encryptData(verificationPayload, passphrase);
      
      // 2. Store setup configuration in local storage
      localStorage.setItem('aether_vault_setup', 'true');
      localStorage.setItem('aether_vault_test_payload', JSON.stringify(encrypted));
      
      state.vaultSetup = true;
      state.vaultLocked = false;
      state.passphrase = passphrase;
      
      elements.masterPassphraseInput.value = "";
      updateVaultAuthUI();
      showToast("Secure Vault successfully initialized!", "success");
      
      // Load empty decrypted note state
      state.notes = [];
      renderVaultNotes();
      resetAutoLockTimer();
    } catch (e) {
      showToast(`Setup failed: ${e.message}`, "error");
    }
  } else {
    // Unlock attempt
    try {
      const testPayloadStr = localStorage.getItem('aether_vault_test_payload');
      if (!testPayloadStr) throw new Error("Verification payload is missing.");
      const testPayload = JSON.parse(testPayloadStr);

      // Verify passphrase works on the test payload
      const verifiedText = await decryptData(testPayload, passphrase);
      if (verifiedText !== "AETHER_VERIFIED_SIGNATURE") {
        throw new Error("Invalid signature decrypted.");
      }

      state.vaultLocked = false;
      state.passphrase = passphrase;
      elements.masterPassphraseInput.value = "";
      updateVaultAuthUI();
      showToast("Vault successfully decrypted.", "success");

      // Load and decrypt notes
      await loadAndDecryptVaultNotes();
      resetAutoLockTimer();
    } catch (e) {
      showToast("Incorrect master passphrase.", "error");
      console.error(e);
    }
  }
}

function lockVault() {
  state.vaultLocked = true;
  state.passphrase = "";
  state.notes = [];
  elements.vaultNotesList.innerHTML = "";
  if (autoLockTimeoutId) clearTimeout(autoLockTimeoutId);
  updateVaultAuthUI();
}

async function loadAndDecryptVaultNotes() {
  const rawNotes = localStorage.getItem('aether_vault_notes');
  const encryptedNotes = rawNotes ? JSON.parse(rawNotes) : [];
  state.notes = [];

  for (const encNote of encryptedNotes) {
    try {
      const plainContent = await decryptData(encNote.cryptoData, state.passphrase);
      state.notes.push({
        id: encNote.id,
        title: encNote.title,
        category: encNote.category,
        content: plainContent
      });
    } catch (e) {
      console.error(`Failed to decrypt note ID ${encNote.id}`, e);
      state.notes.push({
        id: encNote.id,
        title: encNote.title,
        category: encNote.category,
        content: "⚠️ DECRYPTION ERROR: Incorrect key or corrupted data."
      });
    }
  }
  renderVaultNotes();
}

async function saveEncryptedNote(title, category, content) {
  try {
    const cryptoData = await encryptData(content, state.passphrase);
    
    // Read current encrypted items
    const rawNotes = localStorage.getItem('aether_vault_notes');
    const encryptedNotes = rawNotes ? JSON.parse(rawNotes) : [];

    const newNoteId = 'note_' + Date.now();
    const newEncNote = {
      id: newNoteId,
      title: title,
      category: category,
      cryptoData: cryptoData
    };

    encryptedNotes.push(newEncNote);
    localStorage.setItem('aether_vault_notes', JSON.stringify(encryptedNotes));

    // Update in-memory state
    state.notes.push({
      id: newNoteId,
      title: title,
      category: category,
      content: content
    });

    renderVaultNotes();
    showToast("Secret note encrypted and stored.", "success");
    resetAutoLockTimer();
  } catch (e) {
    showToast(`Encryption failed: ${e.message}`, "error");
  }
}

async function deleteVaultNote(id) {
  if (!confirm("Are you sure you want to delete this secret note?")) return;

  // Filter encrypted storage
  const rawNotes = localStorage.getItem('aether_vault_notes');
  const encryptedNotes = rawNotes ? JSON.parse(rawNotes) : [];
  const updatedEncrypted = encryptedNotes.filter(n => n.id !== id);
  localStorage.setItem('aether_vault_notes', JSON.stringify(updatedEncrypted));

  // Filter in-memory state
  state.notes = state.notes.filter(n => n.id !== id);
  renderVaultNotes();
  showToast("Note permanently deleted.", "info");
  resetAutoLockTimer();
}

function renderVaultNotes() {
  elements.vaultNotesList.innerHTML = "";
  if (state.notes.length === 0) {
    elements.vaultNotesList.innerHTML = `<div class="glass-card note-card" style="grid-column: 1/-1; justify-content: center; align-items: center; text-align: center;"><p style="color: var(--text-secondary);">Vault is empty. Add a secret note above.</p></div>`;
    return;
  }

  state.notes.forEach(note => {
    const card = document.createElement('div');
    card.className = "glass-card note-card";
    card.innerHTML = `
      <div class="note-card-header">
        <span class="note-category-tag tag-${note.category.toLowerCase().replace(' ', '-')}">${note.category}</span>
        <button class="note-action-btn note-delete-btn" onclick="deleteVaultNote('${note.id}')">✕</button>
      </div>
      <h4>${note.title}</h4>
      <div class="note-card-body blurred" id="body-${note.id}">${note.content}</div>
      <div class="note-card-actions">
        <button class="note-action-btn" id="btn-reveal-${note.id}" onclick="toggleRevealNote('${note.id}')">👁️ Reveal</button>
      </div>
    `;
    elements.vaultNotesList.appendChild(card);
  });
}

// Expose deleting/revealing notes to window for inline onclick attributes
window.deleteVaultNote = deleteVaultNote;
window.toggleRevealNote = function(id) {
  resetAutoLockTimer();
  const body = document.getElementById(`body-${id}`);
  const btn = document.getElementById(`btn-reveal-${id}`);
  if (body.classList.contains('blurred')) {
    body.classList.remove('blurred');
    btn.innerText = "🙈 Hide";
  } else {
    body.classList.add('blurred');
    btn.innerText = "👁️ Reveal";
  }
};

/* ==========================================================================
   Daily Planner / Task Lifecycle Methods
   ========================================================================== */

function renderPlanner() {
  elements.timelineList.innerHTML = "";

  // Sort tasks chronologically by time
  state.tasks.sort((a, b) => a.time.localeCompare(b.time));

  let totalTasks = state.tasks.length;
  let completedTasks = state.tasks.filter(t => t.completed).length;

  if (totalTasks === 0) {
    elements.timelineList.innerHTML = `<p style="color: var(--text-secondary); text-align: center; margin-top: 40px;">No tasks scheduled for today. Add a new item above.</p>`;
  } else {
    state.tasks.forEach(task => {
      const item = document.createElement('div');
      item.className = `timeline-item ${task.completed ? 'completed' : ''}`;
      item.innerHTML = `
        <div class="timeline-time">${formatTimeStr(task.time)}</div>
        <div class="timeline-checkbox ${task.completed ? 'checked' : ''}" onclick="toggleTask('${task.id}')"></div>
        <div class="task-text">${task.name}</div>
        <span class="task-category-badge cat-${task.category}">${task.category}</span>
        <button class="task-delete-btn" onclick="deleteTask('${task.id}')">✕</button>
      `;
      elements.timelineList.appendChild(item);
    });
  }

  // Update Progress Circle Widgets
  const percent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
  
  // Calculate circumference: 2 * PI * R where R = 24 => C = 150.8
  const circumference = 150.79;
  const offset = circumference - (percent / 100) * circumference;
  elements.plannerProgressCircle.style.strokeDashoffset = offset;
  
  elements.plannerProgressText.innerText = `${percent}%`;
  elements.plannerProgressRatio.innerText = `${completedTasks} of ${totalTasks} tasks`;
}

function addTask(name, time, category) {
  const newTask = {
    id: 'task_' + Date.now() + Math.random().toString(36).substr(2, 4),
    name: name,
    time: time,
    category: category,
    completed: false
  };

  state.tasks.push(newTask);
  localStorage.setItem('aether_tasks', JSON.stringify(state.tasks));
  renderPlanner();
  showToast(`Added task: ${name}`, "success");
}

function toggleTask(id) {
  state.tasks = state.tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
  localStorage.setItem('aether_tasks', JSON.stringify(state.tasks));
  renderPlanner();
}

function deleteTask(id) {
  state.tasks = state.tasks.filter(t => t.id !== id);
  localStorage.setItem('aether_tasks', JSON.stringify(state.tasks));
  renderPlanner();
  showToast("Task removed.", "info");
}

window.toggleTask = toggleTask;
window.deleteTask = deleteTask;

function formatTimeStr(time24) {
  const [hourStr, minStr] = time24.split(":");
  const hour = parseInt(hourStr);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour.toString().padStart(2, '0')}:${minStr} ${ampm}`;
}

/* ==========================================================================
   Travel Concierge Itinerary & Packing List Handlers
   ========================================================================== */

function renderTravel() {
  // Populate trip selector dropdown
  elements.tripSelector.innerHTML = "";
  if (state.trips.length === 0) {
    elements.tripSelector.innerHTML = `<option value="">No Active Trips</option>`;
    elements.itineraryTimelineList.innerHTML = `<p style="color: var(--text-secondary); text-align: center; margin-top: 40px;">No trips created yet. Click "New Trip" to build an itinerary workspace.</p>`;
    elements.itineraryTitle.innerText = "Itinerary Timeline";
    elements.packingList.innerHTML = "";
    elements.packingProgressBar.style.width = "0%";
    return;
  }

  state.trips.forEach(trip => {
    const opt = document.createElement('option');
    opt.value = trip.id;
    opt.text = `${trip.destination} (${formatDateStr(trip.startDate)})`;
    if (trip.id === state.activeTripId) {
      opt.selected = true;
    }
    elements.tripSelector.appendChild(opt);
  });

  const activeTrip = state.trips.find(t => t.id === state.activeTripId);
  if (!activeTrip) return;

  elements.itineraryTitle.innerText = `Itinerary for ${activeTrip.destination}`;

  // Render Itinerary Timeline Items
  elements.itineraryTimelineList.innerHTML = "";
  // Sort by Day, then by Time
  activeTrip.items.sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    return a.time.localeCompare(b.time);
  });

  if (activeTrip.items.length === 0) {
    elements.itineraryTimelineList.innerHTML = `<p style="color: var(--text-secondary); text-align: center; margin-top: 30px;">Timeline is empty. Add flights, lodgings, or activities above.</p>`;
  } else {
    activeTrip.items.forEach(item => {
      const typeIcons = { activity: '🎟️', lodging: '🏨', flight: '✈️' };
      const card = document.createElement('div');
      card.className = `itinerary-card ${item.type}`;
      card.innerHTML = `
        <div class="itinerary-node"></div>
        <div class="itinerary-meta">
          <span class="itinerary-day-tag">Day ${item.day}</span>
          <span class="itinerary-time-tag">${formatTimeStr(item.time)}</span>
        </div>
        <div class="itinerary-main">
          <div class="itinerary-desc">${typeIcons[item.type]} ${item.description}</div>
          <button class="itinerary-delete-btn" onclick="deleteItineraryItem('${item.id}')">✕</button>
        </div>
      `;
      elements.itineraryTimelineList.appendChild(card);
    });
  }

  // Render Packing checklist
  elements.packingList.innerHTML = "";
  let totalPacking = activeTrip.packing.length;
  let packedItems = activeTrip.packing.filter(p => p.checked).length;

  if (totalPacking === 0) {
    elements.packingList.innerHTML = `<p style="color: var(--text-secondary); font-size: 0.85rem; text-align: center; padding: 10px;">Packing list is empty.</p>`;
    elements.packingProgressBar.style.width = "0%";
  } else {
    activeTrip.packing.forEach(item => {
      const packDiv = document.createElement('div');
      packDiv.className = `packing-item ${item.checked ? 'checked' : ''}`;
      packDiv.innerHTML = `
        <div class="packing-checkbox ${item.checked ? 'checked' : ''}" onclick="togglePackingItem('${item.id}')"></div>
        <div class="packing-text">${item.name}</div>
        <button class="packing-delete-btn" onclick="deletePackingItem('${item.id}')">✕</button>
      `;
      elements.packingList.appendChild(packDiv);
    });
    const percent = Math.round((packedItems / totalPacking) * 100);
    elements.packingProgressBar.style.width = `${percent}%`;
  }
}

function addTrip(destination, startDate, endDate) {
  const newTrip = {
    id: 'trip_' + Date.now(),
    destination: destination,
    startDate: startDate,
    endDate: endDate,
    items: [],
    packing: []
  };

  state.trips.push(newTrip);
  state.activeTripId = newTrip.id;
  
  localStorage.setItem('aether_trips', JSON.stringify(state.trips));
  localStorage.setItem('aether_active_trip_id', state.activeTripId);

  renderTravel();
  showToast(`Created trip to ${destination}!`, "success");
}

function addItineraryItem(description, type, day, time) {
  const activeTrip = state.trips.find(t => t.id === state.activeTripId);
  if (!activeTrip) return;

  const newItem = {
    id: 'itinerary_' + Date.now() + Math.random().toString(36).substr(2, 3),
    description: description,
    type: type,
    day: parseInt(day),
    time: time
  };

  activeTrip.items.push(newItem);
  localStorage.setItem('aether_trips', JSON.stringify(state.trips));
  renderTravel();
  showToast("Added itinerary event.", "success");
}

function deleteItineraryItem(id) {
  const activeTrip = state.trips.find(t => t.id === state.activeTripId);
  if (!activeTrip) return;

  activeTrip.items = activeTrip.items.filter(item => item.id !== id);
  localStorage.setItem('aether_trips', JSON.stringify(state.trips));
  renderTravel();
  showToast("Itinerary event removed.", "info");
}

function addPackingItem(name) {
  const activeTrip = state.trips.find(t => t.id === state.activeTripId);
  if (!activeTrip) return;

  const newItem = {
    id: 'packing_' + Date.now() + Math.random().toString(36).substr(2, 3),
    name: name,
    checked: false
  };

  activeTrip.packing.push(newItem);
  localStorage.setItem('aether_trips', JSON.stringify(state.trips));
  renderTravel();
}

function togglePackingItem(id) {
  const activeTrip = state.trips.find(t => t.id === state.activeTripId);
  if (!activeTrip) return;

  activeTrip.packing = activeTrip.packing.map(item => 
    item.id === id ? { ...item, checked: !item.checked } : item
  );
  localStorage.setItem('aether_trips', JSON.stringify(state.trips));
  renderTravel();
}

function deletePackingItem(id) {
  const activeTrip = state.trips.find(t => t.id === state.activeTripId);
  if (!activeTrip) return;

  activeTrip.packing = activeTrip.packing.filter(item => item.id !== id);
  localStorage.setItem('aether_trips', JSON.stringify(state.trips));
  renderTravel();
}

window.deleteItineraryItem = deleteItineraryItem;
window.togglePackingItem = togglePackingItem;
window.deletePackingItem = deletePackingItem;

function formatDateStr(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/* ==========================================================================
   AI Concierge Chat Interaction Methods
   ========================================================================== */

function renderChat() {
  elements.chatMessages.innerHTML = "";
  state.chatHistory.forEach(msg => {
    const div = document.createElement('div');
    div.className = `chat-msg ${msg.sender}`;
    div.innerHTML = parseMarkdownLocal(msg.text);
    elements.chatMessages.appendChild(div);
  });
  elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;

  // Manage suggested action box
  if (state.pendingChatAction) {
    const action = state.pendingChatAction;
    elements.chatSuggestedActionBox.style.display = "flex";
    if (action.type === "IMPORT_TRIP") {
      elements.chatSuggestedActionBox.innerHTML = `
        <div class="chat-action-details">
          <div class="title">Action Detected: Import Trip Itinerary</div>
          <div class="subtitle">Destination: ${action.data.destination}</div>
        </div>
        <button id="chat-execute-action-btn" class="glow-btn" style="padding: 6px 14px; font-size: 0.85rem;">Import Itinerary</button>
      `;
    } else if (action.type === "IMPORT_TASKS") {
      elements.chatSuggestedActionBox.innerHTML = `
        <div class="chat-action-details">
          <div class="title">Action Detected: Import Tasks</div>
          <div class="subtitle">Appends ${action.data.length} tasks to your Daily Planner</div>
        </div>
        <button id="chat-execute-action-btn" class="glow-btn" style="padding: 6px 14px; font-size: 0.85rem;">Import Tasks</button>
      `;
    }

    // Attach click handler for Action Button
    document.getElementById('chat-execute-action-btn').onclick = executePendingChatAction;
  } else {
    elements.chatSuggestedActionBox.style.display = "none";
  }
}

function handleUserMessage(text) {
  if (!text.trim()) return;

  // Append user message
  state.chatHistory.push({ sender: "user", text: text });
  
  // Call Heuristic NLP in chat.js
  const result = processUserQuery(text);

  // Set response and actions
  setTimeout(() => {
    state.chatHistory.push({ sender: "agent", text: result.message });
    state.pendingChatAction = result.action || null;
    renderChat();
  }, 400); // Small delay to feel authentic
  
  renderChat();
}

function executePendingChatAction() {
  if (!state.pendingChatAction) return;

  const action = state.pendingChatAction;
  if (action.type === "IMPORT_TRIP") {
    const data = action.data;
    
    // Create new Trip record
    const tripId = 'trip_' + Date.now();
    const newTrip = {
      id: tripId,
      destination: data.destination,
      startDate: data.startDate,
      endDate: data.endDate,
      items: data.items.map(item => ({
        id: 'itinerary_' + Date.now() + Math.random().toString(36).substr(2, 3),
        description: item.description,
        type: item.type,
        day: item.day || 1,
        time: item.time
      })),
      packing: data.packing.map(packItem => ({
        id: 'packing_' + Date.now() + Math.random().toString(36).substr(2, 3),
        name: packItem,
        checked: false
      }))
    };

    state.trips.push(newTrip);
    state.activeTripId = tripId;

    localStorage.setItem('aether_trips', JSON.stringify(state.trips));
    localStorage.setItem('aether_active_trip_id', state.activeTripId);

    showToast(`Successfully imported itinerary to ${data.destination}!`, "success");
    renderTravel();

  } else if (action.type === "IMPORT_TASKS") {
    const taskList = action.data;
    taskList.forEach(task => {
      state.tasks.push({
        id: 'task_' + Date.now() + Math.random().toString(36).substr(2, 4),
        name: task.name,
        time: task.time,
        category: task.category,
        completed: false
      });
    });

    localStorage.setItem('aether_tasks', JSON.stringify(state.tasks));
    showToast(`Appended ${taskList.length} tasks to Daily Planner!`, "success");
    renderPlanner();
  }

  // Clear pending state
  state.pendingChatAction = null;
  renderChat();
}

// Simple markdown formatter since we cannot use external markdown libs
function parseMarkdownLocal(mdText) {
  let html = mdText;
  
  // Format Headings
  html = html.replace(/^###\s+(.*)$/gm, '<h3>$1</h3>');
  html = html.replace(/^##\s+(.*)$/gm, '<h2>$1</h2>');
  
  // Format Bold text
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  
  // Format Bullet points
  html = html.replace(/^\*\s+(.*)$/gm, '<li>$1</li>');
  // Wrap list items in <ul> if found
  if (html.includes('<li>')) {
    // Simple line-by-line list builder helper
    const lines = html.split('\n');
    let inList = false;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('<li>') || lines[i].includes('<li>')) {
        if (!inList) {
          lines[i] = '<ul>' + lines[i];
          inList = true;
        }
      } else {
        if (inList) {
          lines[i - 1] = lines[i - 1] + '</ul>';
          inList = false;
        }
      }
    }
    if (inList) lines[lines.length - 1] += '</ul>';
    html = lines.join('\n');
  }

  // Convert double newlines to paragraphs
  html = html.replace(/\n\n/g, '<p></p>');
  html = html.replace(/\n/g, '<br>');

  return html;
}

/* ==========================================================================
   Backup & Restore Security Features
   ========================================================================== */

function exportBackup() {
  const backupData = {
    aether_tasks: localStorage.getItem('aether_tasks'),
    aether_trips: localStorage.getItem('aether_trips'),
    aether_active_trip_id: localStorage.getItem('aether_active_trip_id'),
    aether_vault_setup: localStorage.getItem('aether_vault_setup'),
    aether_vault_test_payload: localStorage.getItem('aether_vault_test_payload'),
    aether_vault_notes: localStorage.getItem('aether_vault_notes'),
    exported_at: new Date().toISOString()
  };

  const fileBlob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
  const downloadUrl = URL.createObjectURL(fileBlob);
  
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `aether_secure_backup_${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(downloadUrl);

  showToast("Encrypted backup exported successfully.", "success");
}

function triggerRestore() {
  elements.restoreFileInput.click();
}

function handleRestoreFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const backupData = JSON.parse(e.target.result);
      
      // Basic validation
      if (!backupData.aether_vault_setup) {
        showToast("Invalid backup file structure.", "error");
        return;
      }

      // Overwrite local storage
      if (backupData.aether_tasks) localStorage.setItem('aether_tasks', backupData.aether_tasks);
      if (backupData.aether_trips) localStorage.setItem('aether_trips', backupData.aether_trips);
      if (backupData.aether_active_trip_id) localStorage.setItem('aether_active_trip_id', backupData.aether_active_trip_id);
      if (backupData.aether_vault_setup) localStorage.setItem('aether_vault_setup', backupData.aether_vault_setup);
      if (backupData.aether_vault_test_payload) localStorage.setItem('aether_vault_test_payload', backupData.aether_vault_test_payload);
      if (backupData.aether_vault_notes) localStorage.setItem('aether_vault_notes', backupData.aether_vault_notes);

      showToast("Data restored. Reloading application workspace...", "success");
      setTimeout(() => {
        location.reload();
      }, 1000);
    } catch (err) {
      showToast("Failed to parse backup JSON file.", "error");
      console.error(err);
    }
  };
  reader.readAsText(file);
}

/* ==========================================================================
   Event Binders
   ========================================================================== */

function setupEventListeners() {
  // Navigation / Tabs
  elements.navItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetTab = item.getAttribute('data-tab');
      
      elements.navItems.forEach(i => i.classList.remove('active'));
      elements.tabPanes.forEach(pane => pane.classList.remove('active'));
      
      item.classList.add('active');
      document.getElementById(`tab-${targetTab}`).classList.add('active');
      
      resetAutoLockTimer();
    });
  });

  // Master Auth Form
  elements.authForm.addEventListener('submit', handleVaultAuth);

  // Toggle Password Visiblity
  elements.toggleAuthPwdBtn.addEventListener('click', () => {
    const type = elements.masterPassphraseInput.type === 'password' ? 'text' : 'password';
    elements.masterPassphraseInput.type = type;
    elements.toggleAuthPwdBtn.innerText = type === 'password' ? '👁️' : '🙈';
  });

  // Lock buttons & Inactivity resets
  elements.lockVaultBtn.addEventListener('click', () => {
    lockVault();
    showToast("Vault manually locked.", "info");
  });

  window.addEventListener('click', resetAutoLockTimer);
  window.addEventListener('keydown', resetAutoLockTimer);

  elements.autoLockTimerSelect.addEventListener('change', resetAutoLockTimer);

  // Notes Modal Creation
  elements.addVaultItemBtn.addEventListener('click', () => {
    elements.vaultItemModal.classList.add('active');
    resetAutoLockTimer();
  });

  elements.closeVaultModalBtn.addEventListener('click', () => {
    elements.vaultItemModal.classList.remove('active');
  });

  elements.vaultItemForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = elements.vaultNoteTitleInput.value;
    const category = elements.vaultNoteCategorySelect.value;
    const content = elements.vaultNoteContentInput.value;

    await saveEncryptedNote(title, category, content);

    // Reset inputs & close modal
    elements.vaultNoteTitleInput.value = "";
    elements.vaultNoteContentInput.value = "";
    elements.vaultItemModal.classList.remove('active');
  });

  // Daily Planner Adder
  elements.plannerAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = elements.taskNameInput.value;
    const time = elements.taskTimeInput.value;
    const category = elements.taskCategorySelect.value;

    addTask(name, time, category);

    elements.taskNameInput.value = "";
    elements.taskTimeInput.value = "";
  });

  elements.clearCompletedTasksBtn.addEventListener('click', () => {
    state.tasks = state.tasks.filter(t => !t.completed);
    localStorage.setItem('aether_tasks', JSON.stringify(state.tasks));
    renderPlanner();
    showToast("Cleared completed tasks.", "info");
  });

  // Travel Trip Adder Modal
  elements.addTripBtn.addEventListener('click', () => {
    elements.tripModal.classList.add('active');
  });

  elements.closeTripModalBtn.addEventListener('click', () => {
    elements.tripModal.classList.remove('active');
  });

  elements.tripForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const dest = elements.tripDestinationInput.value;
    const start = elements.tripStartDateInput.value;
    const end = elements.tripEndDateInput.value;

    if (new Date(start) > new Date(end)) {
      showToast("Start date must be before end date.", "error");
      return;
    }

    addTrip(dest, start, end);
    
    // Clear & close
    elements.tripDestinationInput.value = "";
    elements.tripStartDateInput.value = "";
    elements.tripEndDateInput.value = "";
    elements.tripModal.classList.remove('active');
  });

  elements.tripSelector.addEventListener('change', (e) => {
    state.activeTripId = e.target.value;
    localStorage.setItem('aether_active_trip_id', state.activeTripId);
    renderTravel();
  });

  // Itinerary Item adder modal
  elements.addItineraryItemBtn.addEventListener('click', () => {
    const activeTrip = state.trips.find(t => t.id === state.activeTripId);
    if (!activeTrip) {
      showToast("Create a trip workspace first.", "error");
      return;
    }
    elements.itineraryItemModal.classList.add('active');
  });

  elements.closeItineraryModalBtn.addEventListener('click', () => {
    elements.itineraryItemModal.classList.remove('active');
  });

  elements.itineraryItemForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const desc = elements.itineraryDescriptionInput.value;
    const type = elements.itineraryTypeSelect.value;
    const day = elements.itineraryDayInput.value;
    const time = elements.itineraryTimeInput.value;

    addItineraryItem(desc, type, day, time);

    elements.itineraryDescriptionInput.value = "";
    elements.itineraryTimeInput.value = "";
    elements.itineraryItemModal.classList.remove('active');
  });

  // Packing list checker adder
  elements.packingAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = elements.packingItemNameInput.value;
    addPackingItem(name);
    elements.packingItemNameInput.value = "";
  });

  // Chat message submission
  elements.chatInputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const userVal = elements.chatUserInput.value;
    handleUserMessage(userVal);
    elements.chatUserInput.value = "";
  });

  // Quick Preset Templates triggers
  elements.templateButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const templateName = btn.getAttribute('data-template');
      let text = "";
      if (templateName === 'tokyo') text = "Draft a weekend trip to Tokyo";
      else if (templateName === 'morning') text = "Organize my morning routine";
      else if (templateName === 'grocery') text = "Generate a grocery shopping list";

      handleUserMessage(text);
    });
  });

  // Backup & Restore
  elements.backupBtn.addEventListener('click', exportBackup);
  elements.restoreBtn.addEventListener('click', triggerRestore);
  elements.restoreFileInput.addEventListener('change', handleRestoreFile);
}

// Kickstart Lifecycle
window.addEventListener('DOMContentLoaded', initApp);
