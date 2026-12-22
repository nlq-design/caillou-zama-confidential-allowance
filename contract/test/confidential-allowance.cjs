const assert = require("node:assert/strict");
const hre = require("hardhat");
const { ethers, fhevm } = hre;
function customError(signature) {
  const selector = ethers.id(signature).slice(0, 10);
  return err => String(err.data ?? "").startsWith(selector) ||
                String(err.message).includes(selector);
}


async function fixture() {
  assert.equal(fhevm.isMock, true, "never run this suite against a public network");
  const [operator, reader, outsider] = await ethers.getSigners();
  const contract = await ethers.deployContract("ConfidentialAllowance", [reader.address]);
  await contract.waitForDeployment();
  const addr = await contract.getAddress();
  const input = (signer, amount) => fhevm.createEncryptedInput(addr, signer.address).add64(amount).encrypt();
  const init = async (value) => {
    const enc = await input(operator, value);
    await (await contract.setPolicy(enc.handles[0], enc.inputProof)).wait();
  };
  const submit = async (id, value) => {
    const enc = await input(operator, value);
    return contract.evaluate(ethers.id(id), enc.handles[0], enc.inputProof);
  };
  const decision = async (id, signer = reader) => {
    const [exists, handle] = await contract.receipt(ethers.id(id));
    assert.equal(exists, true);
    return fhevm.userDecryptEbool(handle, addr, signer);
  };
  return { operator, reader, outsider, contract, addr, input, init, submit, decision };
}
describe("ConfidentialAllowance on local FHEVM mock", function () {
  it("accepts within and at the ceiling without spending the rejection", async function () {
    const s = await fixture(); await s.init(100n);
    for (const [id, value, expected] of [["a",75n,true],["b",26n,false],["c",25n,true],["d",1n,false]]) {
      await (await s.submit(id, value)).wait();
      assert.equal(await s.decision(id), expected);
    }
  });
  it("rejects zero without changing the quota", async function () {
    const s = await fixture(); await s.init(1n);
    await (await s.submit("zero", 0n)).wait();
    assert.equal(await s.decision("zero"), false);
    await (await s.submit("one", 1n)).wait();
    assert.equal(await s.decision("one"), true);
  });
  it("disallows receipt replay and policy resets", async function () {
    const s = await fixture(); await s.init(1n);
    await (await s.submit("a", 1n)).wait();
    await assert.rejects(s.submit("a", 1n), customError("DuplicateRequest()"));
    await assert.rejects(s.init(10n), customError("PolicyAlreadySet()"));
  });
  it("rejects unauthorized callers and inputs bound to another user", async function () {
    const s = await fixture();
    const wrong = await s.input(s.outsider, 1n);
    await assert.rejects(s.contract.connect(s.outsider).setPolicy(wrong.handles[0],wrong.inputProof), customError("NotOperator()"));
    await assert.rejects(s.contract.setPolicy(wrong.handles[0],wrong.inputProof));
    assert.equal(await s.contract.initialized(), false);
  });
  it("lets the receipt reader decrypt only the receipt, not the budget", async function () {
    const s = await fixture(); await s.init(1n);
    await (await s.submit("a", 1n)).wait();
    assert.equal(await s.decision("a"), true);
    await assert.rejects(s.decision("a", s.outsider));
    const {FhevmType} = require("@fhevm/hardhat-plugin");
    await assert.rejects(fhevm.userDecryptEuint(FhevmType.euint64, await s.contract.remainingHandle(), s.addr, s.reader));
  });
});
