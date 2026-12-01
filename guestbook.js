(() => {
  const section = document.querySelector('#guestbook');
  if (!section) return;

  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
  const api = isLocal ? '/api/guestbook' : (location.protocol === 'https:' ? section.dataset.apiUrl : '');
  if (!api) return;

  const list = section.querySelector('#guestbook-list');
  const listStatus = section.querySelector('#guestbook-list-status');
  const form = section.querySelector('#guestbook-form');
  const postButton = form.querySelector('button');
  const formStatus = section.querySelector('#guestbook-form-status');
  const privateToggle = form.elements.namedItem('private');
  const password = form.elements.namedItem('password');
  const passwordField = section.querySelector('#guestbook-password');
  const entryTemplate = section.querySelector('#guestbook-entry');
  const unlockTemplate = section.querySelector('#guestbook-unlock');
  const formatDate = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Seoul'
  });

  async function request(path, failure, payload) {
    const options = {
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(12000)
    };
    if (payload) {
      options.method = 'POST';
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify(payload);
    }
    let response;
    try {
      response = await fetch(api + path, options);
    } catch {
      throw new Error('Could not connect. Try again.');
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || failure);
    return data;
  }

  function syncPassword() {
    passwordField.hidden = !privateToggle.checked;
    password.disabled = !privateToggle.checked;
    password.required = privateToggle.checked;
    if (!privateToggle.checked) password.value = '';
  }

  function privateNote(id) {
    const details = unlockTemplate.content.firstElementChild.cloneNode(true);
    const unlock = details.querySelector('form');
    const input = unlock.elements.namedItem('password');
    const button = unlock.querySelector('button');
    const status = unlock.querySelector('[role="status"]');
    const message = details.querySelector('.guestbook-message');
    unlock.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      status.textContent = 'Checking password…';
      try {
        const data = await request('/' + encodeURIComponent(id) + '/unlock', 'Could not unlock this note.', {
          password: input.value
        });
        if (details.open) {
          message.textContent = data.message;
          message.hidden = false;
          message.tabIndex = -1;
          message.focus();
          unlock.hidden = true;
        }
      } catch (error) {
        status.textContent = error.message;
      } finally {
        input.value = '';
        button.disabled = false;
      }
    });
    details.addEventListener('toggle', () => {
      if (details.open) return;
      message.textContent = '';
      message.hidden = true;
      status.textContent = '';
      input.value = '';
      unlock.hidden = false;
    });
    return details;
  }

  function renderEntry(entry) {
    const item = entryTemplate.content.firstElementChild.cloneNode(true);
    item.querySelector('strong').textContent = entry.nickname;
    const date = item.querySelector('time');
    date.dateTime = entry.createdAt;
    date.textContent = formatDate.format(new Date(entry.createdAt));
    const message = item.querySelector('.guestbook-message');
    if (entry.isPrivate) message.replaceWith(privateNote(entry.id));
    else message.textContent = entry.message;
    return item;
  }

  async function loadNotes() {
    listStatus.textContent = 'Loading notes…';
    try {
      const { entries } = await request('', 'Could not load notes.');
      list.replaceChildren(...entries.map(renderEntry));
      listStatus.textContent = entries.length ? '' : 'No notes yet.';
    } catch {
      listStatus.textContent = 'Could not load notes.';
    }
  }

  privateToggle.addEventListener('change', syncPassword);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (postButton.disabled) return;
    const nickname = form.elements.namedItem('nickname').value.trim();
    const message = form.elements.namedItem('message').value.trim();
    if (!nickname || !message) {
      formStatus.textContent = 'Enter a nickname and a message.';
      return;
    }
    postButton.disabled = true;
    formStatus.textContent = 'Posting note…';
    try {
      const isPrivate = privateToggle.checked;
      const payload = { nickname, message, isPrivate };
      if (isPrivate) payload.password = password.value;
      await request('', 'Could not post your note.', payload);
      form.reset();
      syncPassword();
      formStatus.textContent = 'Note sent. It will appear after approval.';
    } catch (error) {
      formStatus.textContent = error.message;
    } finally {
      postButton.disabled = false;
    }
  });

  syncPassword();
  section.hidden = false;
  loadNotes();
})();
