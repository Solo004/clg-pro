import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface AvailabilityChartProps {
  data: Array<{
    slot: string;
    Scheduled: number;
    Modified: number;
    Conflict: number;
    Total: number;
  }>;
}

export const AvailabilityChart: React.FC<AvailabilityChartProps> = ({ data }) => {
  return (
    <div className="w-full h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
          <XAxis
            dataKey="slot"
            tick={{ fill: '#4b5563', fontSize: 12, fontWeight: 500 }}
            axisLine={{ stroke: '#d1d5db' }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: '#6b7280', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              border: '1px solid #e5e7eb',
              borderRadius: '6px',
              fontSize: '12px',
              boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
          <Bar dataKey="Scheduled" stackId="a" fill="#2563eb" radius={[0, 0, 0, 0]} maxBarSize={46} />
          <Bar dataKey="Modified" stackId="a" fill="#d97706" radius={[0, 0, 0, 0]} maxBarSize={46} />
          <Bar dataKey="Conflict" stackId="a" fill="#b91c1c" radius={[4, 4, 0, 0]} maxBarSize={46} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
