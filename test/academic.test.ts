import assert from "node:assert/strict";
import { describe, it, before } from "node:test";
import { network } from "hardhat";
import { parseEther, keccak256, toBytes } from "viem";

describe("Academic Blockchain", async function () {
    const { viem } = await network.create();
    const publicClient = await viem.getPublicClient();
    const [admin, professor, student, other, wrongGroupStudent, unassigned] = await viem.getWalletClients();

    let roleManager: any;
    let announcementLog: any;
    let acknowledgmentLog: any;
    let documentRegistry: any;

    before(async function () {
        roleManager = await viem.deployContract("RoleManager");
        announcementLog = await viem.deployContract("AnnouncementLog", [roleManager.address]);
        acknowledgmentLog = await viem.deployContract("AcknowledgmentLog", [roleManager.address, announcementLog.address]);
        documentRegistry = await viem.deployContract("DocumentRegistry", [roleManager.address]);

        const profRole = await roleManager.read.PROFESSOR_ROLE();
        const studRole = await roleManager.read.STUDENT_ROLE();

        await roleManager.write.assignRole([professor.account.address, profRole], { account: admin.account });
        await roleManager.write.assignRole([student.account.address, studRole], { account: admin.account });
        await roleManager.write.assignRole([wrongGroupStudent.account.address, studRole], { account: admin.account });

        await roleManager.write.assignGroup([professor.account.address, "MF1"], { account: admin.account });
        await roleManager.write.assignGroup([student.account.address, "MF1"], { account: admin.account });
        await roleManager.write.assignGroup([wrongGroupStudent.account.address, "MF2"], { account: admin.account });
    });

    // ============================================================
    // RoleManager
    // ============================================================
    describe("RoleManager", () => {
        it("Should assign Admin role to deployer", async function () {
            const hasRole = await roleManager.read.hasRole([await roleManager.read.ADMIN_ROLE(), admin.account.address]);
            assert.equal(hasRole, true);
        });

        it("Should assign Professor role to professor", async function () {
            const isProf = await roleManager.read.isProfessor([professor.account.address]);
            assert.equal(isProf, true);
        });

        it("Should assign Student role to student", async function () {
            const isStud = await roleManager.read.isStudent([student.account.address]);
            assert.equal(isStud, true);
        });

        it("Should assign group MF1 to professor", async function () {
            const group = await roleManager.read.getGroup([professor.account.address]);
            assert.equal(group, "MF1");
        });

        it("Should assign group MF1 to student", async function () {
            const group = await roleManager.read.getGroup([student.account.address]);
            assert.equal(group, "MF1");
        });

        it("Should return isProfessor = false for student", async function () {
            const isProf = await roleManager.read.isProfessor([student.account.address]);
            assert.equal(isProf, false);
        });

        it("Should return None for unassigned user", async function () {
            const role = await roleManager.read.getRole([unassigned.account.address]);
            assert.equal(role, 0);
        });

        it("Should revoke role via revokeRoleCustom", async function () {
            const studRole = await roleManager.read.STUDENT_ROLE();
            // Assign then revoke
            await roleManager.write.assignRole([other.account.address, studRole], { account: admin.account });
            let isStud = await roleManager.read.isStudent([other.account.address]);
            assert.equal(isStud, true);

            await roleManager.write.revokeRoleCustom([other.account.address, studRole], { account: admin.account });
            isStud = await roleManager.read.isStudent([other.account.address]);
            assert.equal(isStud, false);
        });

        it("Should return getUserProfile correctly", async function () {
            const [role, group] = await roleManager.read.getUserProfile([professor.account.address]);
            assert.equal(role, 2); // Professor
            assert.equal(group, "MF1");

            const [role2, group2] = await roleManager.read.getUserProfile([student.account.address]);
            assert.equal(role2, 1); // Student
            assert.equal(group2, "MF1");

            const [role3] = await roleManager.read.getUserProfile([unassigned.account.address]);
            assert.equal(role3, 0); // None
        });

        it("Should revert assignRole from non-admin", async function () {
            try {
                const studRole = await roleManager.read.STUDENT_ROLE();
                await roleManager.write.assignRole([other.account.address, studRole], { account: student.account });
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("AccessControl") || e.message.includes("denied"));
            }
        });
    });

    // ============================================================
    // AnnouncementLog
    // ============================================================
    describe("AnnouncementLog", () => {
        const contentHash = keccak256(toBytes("Examen le 15 mai: Contenu")) as `0x${string}`;
        const contentHash2 = keccak256(toBytes("Test Event: Testing")) as `0x${string}`;

        it("Should publish announcement as professor", async function () {
            const countBefore = await announcementLog.read.announcementCount();
            const tx = await announcementLog.write.publishAnnouncement(
                ["exam", "MF1", contentHash],
                { account: professor.account, value: parseEther("0.001") }
            );
            await publicClient.waitForTransactionReceipt({ hash: tx });
            const countAfter = await announcementLog.read.announcementCount();
            assert.equal(Number(countAfter), Number(countBefore) + 1);
        });

        it("Should get correct announcement data", async function () {
            const announcement = await announcementLog.read.getAnnouncement([1n]);
            assert.equal(announcement.category, "exam");
            assert.equal(announcement.targetGroup, "MF1");
            assert.equal(announcement.contentHash, contentHash);
            assert.equal(announcement.professor.toLowerCase(), professor.account.address.toLowerCase());
        });

        it("Should verify correct content hash", async function () {
            const isValid = await announcementLog.read.verify([1n, contentHash]);
            assert.equal(isValid, true);
        });

        it("Should reject tampered content hash", async function () {
            const tamperedHash = keccak256(toBytes("tampered")) as `0x${string}`;
            const isValid = await announcementLog.read.verify([1n, tamperedHash]);
            assert.equal(isValid, false);
        });

        it("Should emit AnnouncementPublished event", async function () {
            const tx = await announcementLog.write.publishAnnouncement(
                ["general", "all", contentHash2],
                { account: professor.account, value: parseEther("0.001") }
            );
            const receipt = await publicClient.waitForTransactionReceipt({ hash: tx });

            const events = await publicClient.getContractEvents({
                address: announcementLog.address,
                abi: announcementLog.abi,
                eventName: "AnnouncementPublished",
                fromBlock: receipt.blockNumber,
                toBlock: receipt.blockNumber,
            });
            assert.equal(events.length, 1);
        });

        it("Should prevent student from publishing", async function () {
            try {
                await announcementLog.write.publishAnnouncement(
                    ["exam", "MF1", contentHash],
                    { account: student.account }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("OnlyProfessor"));
            }
        });

        it("Should prevent non-role account from publishing", async function () {
            try {
                await announcementLog.write.publishAnnouncement(
                    ["exam", "MF1", contentHash],
                    { account: other.account }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("OnlyProfessor"));
            }
        });

        it("Should revert on incorrect fee", async function () {
            try {
                await announcementLog.write.publishAnnouncement(
                    ["exam", "MF1", contentHash],
                    { account: professor.account, value: parseEther("0.0005") }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("InvalidFee"));
            }
        });

        it("Should revert on empty category", async function () {
            try {
                await announcementLog.write.publishAnnouncement(
                    ["", "MF1", contentHash],
                    { account: professor.account, value: parseEther("0.001") }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("EmptyCategory"));
            }
        });

        it("Should revert on empty target group", async function () {
            try {
                await announcementLog.write.publishAnnouncement(
                    ["exam", "", contentHash],
                    { account: professor.account, value: parseEther("0.001") }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("EmptyTargetGroup"));
            }
        });

        it("Should revert on nonexistent announcement", async function () {
            try {
                await announcementLog.read.getAnnouncement([999n]);
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("AnnouncementNotFound"));
            }
        });

        it("Should return correct getTargetGroup", async function () {
            const tg = await announcementLog.read.getTargetGroup([1n]);
            assert.equal(tg, "MF1");
        });

        it("Should return correct announcementCount via getter", async function () {
            const count = await announcementLog.read.getAnnouncementCount();
            assert.equal(Number(count), 2);
        });
    });

    // ============================================================
    // AcknowledgmentLog
    // ============================================================
    describe("AcknowledgmentLog", () => {
        it("Should acknowledge announcement as student of correct group", async function () {
            const tx = await acknowledgmentLog.write.acknowledge([1n], { account: student.account, value: parseEther("0.0005") });
            await publicClient.waitForTransactionReceipt({ hash: tx });
            const hasRead = await acknowledgmentLog.read.hasStudentAcknowledged([student.account.address, 1n]);
            assert.equal(hasRead, true);
        });

        it("Should return false for unacknowledged announcement", async function () {
            const hasRead = await acknowledgmentLog.read.hasStudentAcknowledged([student.account.address, 2n]);
            assert.equal(hasRead, false);
        });

        it("Should prevent double acknowledgment", async function () {
            try {
                await acknowledgmentLog.write.acknowledge([1n], { account: student.account, value: parseEther("0.0005") });
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("AlreadyAcknowledged"));
            }
        });

        it("Should prevent professor from acknowledging", async function () {
            try {
                await acknowledgmentLog.write.acknowledge([1n], { account: professor.account });
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("OnlyStudent"));
            }
        });

        it("Should prevent non-role from acknowledging", async function () {
            try {
                await acknowledgmentLog.write.acknowledge([1n], { account: unassigned.account });
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("OnlyStudent"));
            }
        });

        it("Should prevent wrong group student from acknowledging targeted announcement", async function () {
            const contentHash = keccak256(toBytes("MF2 Only Content")) as `0x${string}`;
            // Publish announcement targeting MF2
            const tx = await announcementLog.write.publishAnnouncement(
                ["exam", "MF2", contentHash],
                { account: professor.account, value: parseEther("0.001") }
            );
            await publicClient.waitForTransactionReceipt({ hash: tx });

            try {
                // Student is in MF1, announcement targets MF2
                await acknowledgmentLog.write.acknowledge([3n], { account: student.account, value: parseEther("0.0005") });
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("WrongGroup"));
            }
        });

        it("Should prevent acknowledgement of nonexistent announcement", async function () {
            try {
                await acknowledgmentLog.write.acknowledge([999n], { account: student.account, value: parseEther("0.0005") });
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("AnnouncementDoesNotExist"));
            }
        });

        it("Should return correct total acknowledgments", async function () {
            const total = await acknowledgmentLog.read.getTotalAcknowledgments();
            assert.equal(Number(total), 1);
        });

        it("Should return acknowledgments by announcement", async function () {
            const acks = await acknowledgmentLog.read.getAcknowledgmentsByAnnouncement([1n]);
            assert.equal(acks.length, 1);
            assert.equal(acks[0].student.toLowerCase(), student.account.address.toLowerCase());
        });
    });

    // ============================================================
    // DocumentRegistry
    // ============================================================
    describe("DocumentRegistry", () => {
        const fileHash = ("0x" + "a".repeat(64)) as `0x${string}`;
        const fileHash2 = ("0x" + "b".repeat(64)) as `0x${string}`;

        it("Should register document as professor", async function () {
            const countBefore = await documentRegistry.read.documentCount();
            const tx = await documentRegistry.write.registerDocument(
                ["cours.pdf", fileHash, "MF1"],
                { account: professor.account, value: parseEther("0.001") }
            );
            await publicClient.waitForTransactionReceipt({ hash: tx });
            const countAfter = await documentRegistry.read.documentCount();
            assert.equal(Number(countAfter), Number(countBefore) + 1);
        });

        it("Should get correct document data", async function () {
            const doc = await documentRegistry.read.getDocument([1n]);
            assert.equal(doc.fileName, "cours.pdf");
            assert.equal(doc.fileHash, fileHash);
            assert.equal(doc.targetGroup, "MF1");
        });

        it("Should verify correct document hash", async function () {
            const isValid = await documentRegistry.read.verifyDocument([1n, fileHash]);
            assert.equal(isValid, true);
        });

        it("Should reject tampered document hash", async function () {
            const isValid = await documentRegistry.read.verifyDocument([1n, fileHash2]);
            assert.equal(isValid, false);
        });

        it("Should prevent student from registering", async function () {
            try {
                await documentRegistry.write.registerDocument(
                    ["test.pdf", fileHash, "all"],
                    { account: student.account }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("OnlyProfessor"));
            }
        });

        it("Should prevent non-role from registering", async function () {
            try {
                await documentRegistry.write.registerDocument(
                    ["test.pdf", fileHash, "all"],
                    { account: unassigned.account }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("OnlyProfessor"));
            }
        });

        it("Should revert on incorrect fee", async function () {
            try {
                await documentRegistry.write.registerDocument(
                    ["test.pdf", fileHash, "all"],
                    { account: professor.account, value: parseEther("0.0005") }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("InvalidFee"));
            }
        });

        it("Should revert on empty fileName", async function () {
            try {
                await documentRegistry.write.registerDocument(
                    ["", fileHash, "all"],
                    { account: professor.account, value: parseEther("0.001") }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("EmptyFileName"));
            }
        });

        it("Should revert on empty fileHash (bytes32(0))", async function () {
            const zeroHash = ("0x" + "0".repeat(64)) as `0x${string}`;
            try {
                await documentRegistry.write.registerDocument(
                    ["test.pdf", zeroHash, "all"],
                    { account: professor.account, value: parseEther("0.001") }
                );
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("InvalidHash"));
            }
        });

        it("Should revert on nonexistent document", async function () {
            try {
                await documentRegistry.read.getDocument([999n]);
                assert.fail("Should revert");
            } catch (e: any) {
                assert(e.message.includes("DocumentNotFound"));
            }
        });

        it("Should return correct documentCount via getter", async function () {
            const count = await documentRegistry.read.getDocumentCount();
            assert.equal(Number(count), 1);
        });
    });
});
