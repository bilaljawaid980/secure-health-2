
const { ethers } = require("hardhat");

async function main() {
    const recipient = "0xe39114c064c29913bd5b4af165ab942a0279104a"; // User's address from logs
    const amount = ethers.parseEther("1000");

    const [signer] = await ethers.getSigners();
    const tx = await signer.sendTransaction({
        to: recipient,
        value: amount,
    });

    await tx.wait();
    console.log(`Transferred 1000 ETH from ${signer.address} to ${recipient}`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
