import { QueryInterface } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    // Sequencial (não Promise.all): remover o índice antes que a constraint
    // que o exige tenha sido removida causa "cannot drop index because
    // constraint ... requires it" em Postgres quando as duas rodam em paralelo.
    await queryInterface.removeConstraint("Queues", "Queues_color_key");
    await queryInterface.removeConstraint("Queues", "Queues_name_key");
    await queryInterface.removeIndex("Queues", "Queues_color_key").catch(() => {});
    await queryInterface.removeIndex("Queues", "Queues_name_key").catch(() => {});
  },

  down: (queryInterface: QueryInterface) => {
    return Promise.all([
      queryInterface.addConstraint("Queues", ["color"], {
        name: "Queues_color_key",
        type: 'unique'
      }),
      queryInterface.addConstraint("Queues", ["name"], {
        name: "Queues_name_key",
        type: 'unique'
      }),
    ]);
  }
};
