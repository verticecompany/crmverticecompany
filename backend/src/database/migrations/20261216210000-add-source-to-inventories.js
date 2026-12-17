"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const table = await queryInterface.describeTable("Inventories");
    if (!table.source) {
      await queryInterface.addColumn("Inventories", "source", {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: "manual"
      });
    }
  },

  down: async queryInterface => {
    const table = await queryInterface.describeTable("Inventories");
    if (table.source) {
      await queryInterface.removeColumn("Inventories", "source");
    }
  }
};
