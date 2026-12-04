import api from "./api";

const groqIntegrationService = {
  async getIntegration() {
    const { data } = await api.get("/groq/integration");
    return data;
  },
  async saveIntegration(payload) {
    const { data } = await api.put("/groq/integration", payload);
    return data;
  },
  async testIntegration(payload) {
    const { data } = await api.post("/groq/test", payload);
    return data;
  }
};

export default groqIntegrationService;
