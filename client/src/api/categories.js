import { request } from "./request";

const API_URL = `${import.meta.env.VITE_API_URL}/categories`;

export async function getCategories() {
  const result = await request(API_URL);

  if (Array.isArray(result)) return result;
  if (Array.isArray(result.data)) return result.data;

  return [];
}

export function createCategory(name) {
  return request(API_URL, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function updateCategory(id, name) {
  return request(`${API_URL}/${id}`, {
    method: "PUT",
    body: JSON.stringify({ name }),
  });
}

export function deleteCategory(id) {
  return request(`${API_URL}/${id}`, {
    method: "DELETE",
  });
}
