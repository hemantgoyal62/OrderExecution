// Simple sleep helper (you can also reuse your existing one)
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export type DexName = "raydium" | "meteora";

export type DexQuote = {
  dex: DexName;
  price: number;
  fee: number;
};

export type ExecuteSwapResult = {
  dex: DexName;
  txHash: string;
  executedPrice: number;
};

function generateMockTxHash(): string {
  return (
    "0x" +
    Array.from({ length: 64 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join("")
  );
}

export class MockDexRouter {
  private readonly basePrice: number;

  constructor(basePrice?: number) {
    // Generate a random base price between 50 and 200 if not provided
    // This ensures each instance has a different base price for more realistic simulation
    this.basePrice = basePrice ?? (50 + Math.random() * 150);
  }

  async getRaydiumQuote(
    tokenIn: string,
    tokenOut: string,
    amount: number
  ): Promise<DexQuote> {
    // Simulate network latency
    await sleep(1000);

    const price =
      this.basePrice *
      (0.98 + Math.random() * 0.04); // ~±2% around 98–102% of base
    const fee = 0.003;

    return {
      dex: "raydium",
      price,
      fee
    };
  }

  async getMeteoraQuote(
    tokenIn: string,
    tokenOut: string,
    amount: number
  ): Promise<DexQuote> {
    await sleep(1000);

    const price =
      this.basePrice *
      (0.97 + Math.random() * 0.05); // a bit wider variance than Raydium
    const fee = 0.002;

    return {
      dex: "meteora",
      price,
      fee
    };
  }

  /**
   * Returns the *better* quote (e.g. higher price for tokenOut).
   */
  async getBestRoute(
    tokenIn: string,
    tokenOut: string,
    amount: number
  ): Promise<{
    best: DexQuote;
    raydium: DexQuote;
    meteora: DexQuote;
  }> {
    const [raydium, meteora] = await Promise.all([
      this.getRaydiumQuote(tokenIn, tokenOut, amount),
      this.getMeteoraQuote(tokenIn, tokenOut, amount)
    ]);

    // For a simple swap, "better" = higher output price after fee.
    const raydiumNet = raydium.price * (1 - raydium.fee);
    const meteoraNet = meteora.price * (1 - meteora.fee);

    const best = raydiumNet >= meteoraNet ? raydium : meteora;

    return { best, raydium, meteora };
  }

  async executeSwap(
    dex: DexName,
    order: { tokenIn: string; tokenOut: string; amount: number }
  ): Promise<ExecuteSwapResult> {
    // Simulate 2–3s execution time
    await sleep(6000 + Math.random() * 1000);

    // For mock: executedPrice = basePrice +/- small noise
    const executedPrice =
      this.basePrice *
      (0.99 + Math.random() * 0.02); // ~±1% around base

    return {
      dex,
      txHash: generateMockTxHash(),
      executedPrice
    };
  }
}