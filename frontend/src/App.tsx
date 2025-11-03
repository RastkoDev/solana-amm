import { FC } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { WalletProvider } from './components/WalletProvider';
import { Layout } from './components/Layout';
import { SwapPage } from './pages/Swap';
import { LiquidityPage } from './pages/Liquidity';
import { PoolsPage } from './pages/Pools';

const App: FC = () => {
  return (
    <BrowserRouter>
      <WalletProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<SwapPage />} />
            <Route path="/liquidity" element={<LiquidityPage />} />
            <Route path="/pools" element={<PoolsPage />} />
          </Routes>
        </Layout>
      </WalletProvider>
    </BrowserRouter>
  );
};

export default App;
