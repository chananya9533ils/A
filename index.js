// ========== Utility ==========
const getEl = id => document.getElementById(id);
const show = el => el.style.display = '';
const hide = el => el.style.display = 'none';
const messageBar = getEl('messageBar');

const JSONBIN_BIN_ID = 'your-bin-id-here';       // Replace with your Bin ID
const JSONBIN_API_KEY = 'your-api-key-here';     // Replace with your API key
const JSONBIN_ENDPOINT = `https://api.jsonbin.io/v3/b/${JSONBIN_BIN_ID}`;

// Show message in message bar for a duration (ms)
function showMessage(msg, duration = 3000) {
  messageBar.textContent = msg;
  messageBar.style.opacity = 1;
  setTimeout(() => messageBar.style.opacity = 0, duration);
}

// Copy Note ID from input
function copyNoteId() {
  const noteId = getEl('noteId').value.trim();
  if (!noteId) return showMessage("No Note ID to copy.");
  navigator.clipboard.writeText(noteId);
  showMessage("Note ID copied!");
}

// ========== Theme & UI Toggles ==========

// Toggle Recent Notes panel
getEl('toggleRecentNotesBtn').addEventListener('click', () => {
  const panel = getEl('recentNotesPanel');
  panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
});

// Dark mode toggle
document.querySelector('.dark-toggle').addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
});

// Load dark mode setting on page load
if (localStorage.getItem('darkMode') === 'true') {
  document.body.classList.add('dark-mode');
}

// Toggle PIN field visibility based on checkbox
function togglePinField() {
  const pinContainer = getEl('pinContainer');
  pinContainer.style.display = getEl('requirePin').checked ? 'block' : 'none';
}

// Toggle password or pin input visibility (show/hide password)
function toggleVisibility(id) {
  const input = getEl(id);
  input.type = input.type === 'password' ? 'text' : 'password';
}

// ========== Password Strength Checker ==========
function checkPasswordStrength() {
  const pwd = getEl('password').value;
  const bar = getEl('passwordStrength');

  if (pwd.length < 4) {
    bar.textContent = "";
    return;
  }

  if (pwd.length > 4) {
    bar.textContent = "";
    return;
  }

  if (pwd === "1111" || pwd === "1234") {
    bar.textContent = "Password strength: extremely weak";
    bar.style.color = "red";
    return;
  }

  if (/^(\d)\1{3}$/.test(pwd)) { // same digit repeated 4 times
    bar.textContent = "Password strength: weak";
    bar.style.color = "orange";
    return;
  }

  bar.textContent = "Password strength: strong";
  bar.style.color = "green";
}

// ========== Save Notes Online (JSONBin) ==========
async function saveNotesToJSONBin(notesObject) {
  try {
    const response = await fetch(JSONBIN_ENDPOINT, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Master-Key': JSONBIN_API_KEY,
      },
      body: JSON.stringify(notesObject),
    });

    if (!response.ok) throw new Error(`Save failed: ${response.statusText}`);

    showMessage('Notes saved online (JSONBin)!');
  } catch (error) {
    showMessage('Error saving notes online: ' + error.message);
  }
}

// ========== Load Notes from JSONBin ==========
async function loadNotesFromJSONBin() {
  try {
    const response = await fetch(`${JSONBIN_ENDPOINT}/latest`, {
      headers: {
        'X-Master-Key': JSONBIN_API_KEY,
      },
    });

    if (!response.ok) throw new Error(`Load failed: ${response.statusText}`);

    const data = await response.json();
    const notes = data.record;

    if (notes && typeof notes === 'object') {
      Object.keys(notes).forEach(key => {
        localStorage.setItem(key, notes[key]);
      });
      renderRecentNotes();
      showMessage('Notes loaded from JSONBin!');
    } else {
      showMessage('No notes found online.');
    }
  } catch (error) {
    showMessage('Error loading notes online: ' + error.message);
  }
}

// ========== Save Note ==========
function saveNote() {
  const noteId = getEl('noteId').value.trim();
  const password = getEl('password').value;
  const pin = getEl('requirePin').checked ? getEl('pin').value : null;
  const content = getEl('noteContent').value;
  const rememberLocal = getEl('rememberMe').checked;
  const rememberOnline = getEl('rememberOnline').checked;
  const memoryOptionHint = getEl('memoryOptionHint').checked;
  const memoryOptionRecent = getEl('memoryOptionRecent').checked;
  const memoryOptionNone = getEl('memoryOptionNone').checked;

  const hint = memoryOptionHint ? getEl('noteIdHint').value.trim() : '';

  if (!noteId || !password || password.length < 4 || !content) {
    return showMessage("Please complete all required fields.");
  }

  const note = { password, pin, content, hint, created: Date.now() };

  // Save locally: localStorage or sessionStorage
  const storage = rememberLocal ? localStorage : sessionStorage;
  storage.setItem(`note-${noteId}`, JSON.stringify(note));

  // Save to recent notes if option selected
  if (memoryOptionRecent) {
    saveRecentNoteId(noteId);
  }

  showMessage(`Note "${noteId}" saved successfully.`);

  // Save notes online if checked
  if (rememberOnline) {
    const notesToSave = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key.startsWith('note-')) {
        notesToSave[key] = localStorage.getItem(key);
      }
    }
    saveNotesToJSONBin(notesToSave);
  }
}

// ========== Export Notes (localStorage) ==========
function exportNotes() {
  const notesToExport = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith('note-')) {
      notesToExport[key] = localStorage.getItem(key);
    }
  }

  if (Object.keys(notesToExport).length === 0) {
    showMessage('No notes found to export.');
    return;
  }

  const dataStr = JSON.stringify(notesToExport, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = 'secure-notes-export.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showMessage('Notes exported to file.');
}

// ========== Import Notes ==========
function importNotes(event) {
  const file = event.target.files[0];
  if (!file) return showMessage('No file selected.');

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const importedNotes = JSON.parse(e.target.result);
      if (typeof importedNotes !== 'object') {
        showMessage('Invalid file format.');
        return;
      }

      let count = 0;
      Object.keys(importedNotes).forEach(key => {
        if (key.startsWith('note-')) {
          localStorage.setItem(key, importedNotes[key]);
          count++;
        }
      });

      if (count > 0) {
        renderRecentNotes();
        showMessage(`${count} notes imported successfully.`);
      } else {
        showMessage('No valid notes found in the file.');
      }
    } catch {
      showMessage('Error parsing file.');
    }
  };
  reader.readAsText(file);

  // Clear the file input so same file can be imported again if needed
  event.target.value = '';
}

// ========== Reset Form ==========
function resetForm() {
  getEl('noteId').value = '';
  getEl('password').value = '';
  getEl('noteContent').value = '';
  getEl('pin').value = '';
  getEl('noteIdHint').value = '';
  getEl('passwordStrength').textContent = '';
  getEl('requirePin').checked = false;
  getEl('rememberMe').checked = false;
  getEl('rememberOnline').checked = false;
  getEl('memoryOptionHint').checked = false;
  getEl('memoryOptionRecent').checked = true;
  getEl('memoryOptionNone').checked = false;
  hide(getEl('pinContainer'));
  hide(getEl('hintInputContainer'));
}

// ========== Recent Notes Handling ==========
function saveRecentNoteId(noteId) {
  let notes = JSON.parse(localStorage.getItem('recentNotes') || '[]');
  if (!notes.includes(noteId)) {
    notes.unshift(noteId);
    if (notes.length > 10) notes.pop();
    localStorage.setItem('recentNotes', JSON.stringify(notes));
    renderRecentNotes();
  }
}

getEl('closeRecentBtn').addEventListener('click', () => {
  hide(getEl('recentNotesPanel'));
});

function renderRecentNotes() {
  const list = getEl('recentNotesList');
  list.innerHTML = '';
  const notes = JSON.parse(localStorage.getItem('recentNotes') || '[]');
  notes.forEach(id => {
    const li = document.createElement('li');
    li.textContent = id;
    li.tabIndex = 0;
    li.onclick = () => getEl('unlockNoteId').value = id;
    li.onkeypress = e => { if (e.key === 'Enter') getEl('unlockNoteId').value = id; };
    list.appendChild(li);
  });
}
renderRecentNotes();

// ========== Unlock Note ==========
let unlockAttempts = 0;
let lockedOutUntil = 0;

function unlockNote() {
  const now = Date.now();
  if (now < lockedOutUntil) {
    const minutesLeft = Math.ceil((lockedOutUntil - now) / 60000);
    return showMessage(`Locked out. Try again in ${minutesLeft} minute(s).`);
  }

  const noteId = getEl('unlockNoteId').value.trim();
  const password = getEl('unlockPassword').value;
  const usePin = getEl('unlockUsePin').checked;
  const pin = usePin ? getEl('unlockPin').value : null;

  const storedNote = localStorage.getItem(`note-${noteId}`) || sessionStorage.getItem(`note-${noteId}`);
  if (!storedNote) return showMessage("Note not found.");

  const note = JSON.parse(storedNote);

  if (note.password === password && (!note.pin || note.pin === pin)) {
    unlockAttempts = 0;
    show(getEl('unlockedNote'));
    getEl('unlockedNote').value = note.content;

    // Show/hide PIN input in unlock section
    if (note.pin) {
      show(getEl('pinInputGroup'));
    } else {
      hide(getEl('pinInputGroup'));
    }

    // Reset editing checkbox and make textarea readonly by default
    getEl('editToggle').checked = false;
    getEl('unlockedNote').readOnly = true;

    showMessage("Note unlocked.");
  } else {
    unlockAttempts++;
    if (unlockAttempts >= 5) {
      lockedOutUntil = now + 5 * 60000;
      showMessage("Too many attempts. Locked out for 5 minutes.");
    } else {
      const hintMsg = note.hint ? ` (Hint: ${note.hint})` : '';
      showMessage(`Password incorrect. Please try again.${hintMsg}`);
    }
  }
}

// ========== Edit / Save / Cancel Editing ==========
function toggleEdit() {
  const editable = getEl('editToggle').checked;
  getEl('unlockedNote').readOnly = !editable;
  if (!editable) {
    getEl('saveEditBtn').style.display = 'none';
    getEl('cancelEditBtn').style.display = 'none';
  } else {
    getEl('saveEditBtn').style.display = '';
    getEl('cancelEditBtn').style.display = '';
  }
}

function saveEditedNote() {
  const noteId = getEl('unlockNoteId').value.trim();
  if (!noteId) return showMessage("No note loaded.");

  const content = getEl('unlockedNote').value;
  if (!content) return showMessage("Note content cannot be empty.");

  let note = localStorage.getItem(`note-${noteId}`) || sessionStorage.getItem(`note-${noteId}`);
  if (!note) return showMessage("Note not found.");
  note = JSON.parse(note);

  note.content = content;

  if (localStorage.getItem(`note-${noteId}`)) {
    localStorage.setItem(`note-${noteId}`, JSON.stringify(note));
  } else {
    sessionStorage.setItem(`note-${noteId}`, JSON.stringify(note));
  }

  getEl('unlockedNote').readOnly = true;
  getEl('editToggle').checked = false;
  getEl('saveEditBtn').style.display = 'none';
  getEl('cancelEditBtn').style.display = 'none';

  showMessage("Changes saved.");
}

function cancelEditing() {
  const noteId = getEl('unlockNoteId').value.trim();
  if (!noteId) return showMessage("No note loaded.");

  let note = localStorage.getItem(`note-${noteId}`) || sessionStorage.getItem(`note-${noteId}`);
  if (!note) return showMessage("Note not found.");
  note = JSON.parse(note);

  getEl('unlockedNote').value = note.content;
  getEl('unlockedNote').readOnly = true;
  getEl('editToggle').checked = false;
  getEl('saveEditBtn').style.display = 'none';
  getEl('cancelEditBtn').style.display = 'none';

  showMessage("Editing canceled.");
}

// ========== Delete Note ==========
function deleteNote() {
  const noteId = getEl('unlockNoteId').value.trim();
  if (!noteId) return showMessage("No note loaded.");

  if (!confirm(`Are you sure you want to delete note "${noteId}"? This cannot be undone.`)) return;

  localStorage.removeItem(`note-${noteId}`);
  sessionStorage.removeItem(`note-${noteId}`);

  // Remove from recent notes list
  let recentNotes = JSON.parse(localStorage.getItem('recentNotes') || '[]');
  recentNotes = recentNotes.filter(id => id !== noteId);
  localStorage.setItem('recentNotes', JSON.stringify(recentNotes));
  renderRecentNotes();

  hide(getEl('unlockedNote'));
  showMessage(`Note "${noteId}" deleted.`);
}

// ========== Copy Unlocked Note Content ==========
function copyUnlockedNote() {
  const content = getEl('unlockedNote').value;
  if (!content) return showMessage("Nothing to copy.");
  navigator.clipboard.writeText(content);
  showMessage("Note content copied.");
}

// ========== Paste from Clipboard to Unlocked Note ==========
function pasteToUnlockedNote() {
  navigator.clipboard.readText().then(text => {
    if (text) {
      getEl('unlockedNote').value = text;
      showMessage("Pasted content into note.");
    } else {
      showMessage("Clipboard is empty.");
    }
  }).catch(() => {
    showMessage("Clipboard access denied.");
  });
}

// ========== Event Listeners Setup ==========

document.addEventListener('DOMContentLoaded', () => {
  // PIN field toggle
  getEl('requirePin').addEventListener('change', togglePinField);

  // Password strength checker
  getEl('password').addEventListener('input', checkPasswordStrength);

  // Hint input toggle
  getEl('memoryOptionHint').addEventListener('change', () => {
    if (getEl('memoryOptionHint').checked) show(getEl('hintInputContainer'));
    else hide(getEl('hintInputContainer'));
  });
  getEl('memoryOptionRecent').addEventListener('change', () => {
    if (getEl('memoryOptionRecent').checked) hide(getEl('hintInputContainer'));
  });
  getEl('memoryOptionNone').addEventListener('change', () => {
    if (getEl('memoryOptionNone').checked) hide(getEl('hintInputContainer'));
  });

  // Editable toggle
  getEl('editToggle').addEventListener('change', toggleEdit);

  // Close recent notes panel
  getEl('closeRecentBtn').addEventListener('click', () => hide(getEl('recentNotesPanel')));

  // Load notes from JSONBin on page load if user previously had rememberOnline checked (optional)
  if (localStorage.getItem('rememberOnline') === 'true') {
    getEl('rememberOnline').checked = true;
    loadNotesFromJSONBin();
  }

  // Save state of rememberOnline checkbox in localStorage
  getEl('rememberOnline').addEventListener('change', e => {
    localStorage.setItem('rememberOnline', e.target.checked);
    if (e.target.checked) {
      loadNotesFromJSONBin();
    }
  });

  resetForm();
});
