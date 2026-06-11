import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const DeployModule = buildModule("DeployModule", (m) => {
  
  // 1 — Déployer RoleManager EN PREMIER
  const roleManager = m.contract("RoleManager");

  // 2 — Déployer les 3 autres avec l'adresse de RoleManager
  const announcementLog = m.contract("AnnouncementLog", [roleManager]);
  
  const documentRegistry = m.contract("DocumentRegistry", [roleManager]);
  
  const acknowledgmentLog = m.contract("AcknowledgmentLog", [roleManager, announcementLog]);

  return {
    roleManager,
    announcementLog,
    documentRegistry,
    acknowledgmentLog,
  };
});

export default DeployModule;