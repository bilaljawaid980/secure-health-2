import hre from "hardhat";

async function main() {
    const HealthcareRecords = await hre.ethers.getContractFactory("HealthcareRecords");
    const healthcareRecords = await HealthcareRecords.deploy();

    await healthcareRecords.waitForDeployment();

    console.log(
        `HealthcareRecords deployed to ${healthcareRecords.target}`
    );
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
