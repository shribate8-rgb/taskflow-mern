const API_URL = `${import.meta.env.VITE_API_URL}/tasks`;

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message || result.error || `Request failed: ${response.status}`
    );
  }

  return result;
}

// Backend response array किंवा { tasks: [...] } / { data: [...] } असू शकतो.
export async function getTasks(filters = {}) {
  const params = new URLSearchParams();

  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  if (filters.status) {
    params.set("status", filters.status);
  }

  if (filters.priority) {
    params.set("priority", filters.priority);
  }

  const query = params.toString();
  const result = await request(`${API_URL}${query ? `?${query}` : ""}`);

  if (Array.isArray(result)) return result;
  if (Array.isArray(result.tasks)) return result.tasks;
  if (Array.isArray(result.data)) return result.data;

  return [];
}

export function createTask(task) {
  return request(API_URL, {
    method: "POST",
    body: JSON.stringify(task),
  });
}

export function updateTask(id, task) {
  return request(`${API_URL}/${id}`, {
    method: "PUT",
    body: JSON.stringify(task),
  });
}

export function deleteTask(id) {
  return request(`${API_URL}/${id}`, {
    method: "DELETE",
  });
}