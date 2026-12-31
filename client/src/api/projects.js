import { request } from "./request";

const API_URL = `${import.meta.env.VITE_API_URL}/projects`;

export async function getProjects() {
  const result = await request(API_URL);

  if (Array.isArray(result)) return result;
  if (Array.isArray(result.data)) return result.data;

  return [];
}

export async function getProject(id) {
  const result = await request(`${API_URL}/${id}`);
  return result.data || result;
}

export function createProject(name) {
  return request(API_URL, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function updateProject(id, name) {
  return request(`${API_URL}/${id}`, {
    method: "PUT",
    body: JSON.stringify({ name }),
  });
}

export function deleteProject(id) {
  return request(`${API_URL}/${id}`, {
    method: "DELETE",
  });
}
