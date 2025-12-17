
const { ethers } = require("hardhat");

async function main() {
    const recipient = "0xe39114c064c29913bd5b4af165ab942a0279104a"; // User's address
    const provider = ethers.provider;
    const balance = await provider.getBalance(recipient);
    console.log(`Balance of ${recipient}: ${ethers.formatEther(balance)} ETH`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
