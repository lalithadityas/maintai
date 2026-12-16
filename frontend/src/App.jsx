import React from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import AiCopilot from './pages/AiCopilot'
import Alerts from './pages/Alerts'
import AnomalyDetection from './pages/AnomalyDetection'
import CommandCenter from './pages/CommandCenter'
import InventoryIntelligence from './pages/InventoryIntelligence'
import LandingPage from './pages/LandingPage'
import Machines from './pages/Machines'
import MaintenancePriorities from './pages/MaintenancePriorities'
import WhatIfSimulator from './pages/WhatIfSimulator'

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/dashboard"
          element={
            <Layout>
              <CommandCenter />
            </Layout>
          }
        />
        <Route
          path="/machines"
          element={
            <Layout>
              <Machines />
            </Layout>
          }
        />
        <Route
          path="/anomaly-detection"
          element={
            <Layout>
              <AnomalyDetection />
            </Layout>
          }
        />
        <Route
          path="/alerts"
          element={
            <Layout>
              <Alerts />
            </Layout>
          }
        />
        <Route
          path="/inventory"
          element={
            <Layout>
              <InventoryIntelligence />
            </Layout>
          }
        />
        <Route
          path="/maintenance"
          element={
            <Layout>
              <MaintenancePriorities />
            </Layout>
          }
        />
        <Route
          path="/copilot"
          element={
            <Layout>
              <AiCopilot />
            </Layout>
          }
        />
        <Route
          path="/simulator"
          element={
            <Layout>
              <WhatIfSimulator />
            </Layout>
          }
        />
      </Routes>
    </>
  )
}
