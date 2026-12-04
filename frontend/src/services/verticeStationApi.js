import api from "./api";

const BASE = "/api/vertice-station";

export async function listCollections() {
  const { data } = await api.get(`${BASE}/collections`);
  return data;
}

export async function listDocs(collection) {
  const { data } = await api.get(`${BASE}/collections/${collection}`);
  return data;
}

export async function upsertDoc(collection, docId, docData) {
  const { data } = await api.put(`${BASE}/collections/${collection}/${docId}`, {
    data: docData,
  });
  return data;
}

export async function createDoc(collection, docData) {
  const { data } = await api.post(`${BASE}/collections/${collection}`, {
    data: docData,
  });
  return data;
}

export async function deleteDoc(collection, docId) {
  const { data } = await api.delete(`${BASE}/collections/${collection}/${docId}`);
  return data;
}

export async function testAgent(payload) {
  const { data } = await api.post(`${BASE}/agent-test`, payload);
  return data;
}
