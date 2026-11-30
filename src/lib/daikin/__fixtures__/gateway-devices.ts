/** Ingekort voorbeeld van GET /v1/gateway-devices voor een lucht-lucht warmtepomp (zelf opgesteld). */
export const gatewayDevices = [
  {
    id: "gw-1",
    deviceModel: "dx4",
    isCloudConnectionUp: { settable: false, value: true },
    managementPoints: [
      { embeddedId: "gateway", managementPointType: "gateway" },
      {
        embeddedId: "climateControl",
        managementPointType: "climateControl",
        name: { settable: false, value: "Living" },
        onOffMode: { settable: true, values: ["on", "off"], value: "on" },
        operationMode: { settable: true, values: ["auto", "heating", "cooling", "dry", "fanOnly"], value: "heating" },
        isInErrorState: { settable: false, value: false },
        sensoryData: {
          settable: false,
          value: {
            roomTemperature: { settable: false, unit: "°C", value: 20.5 },
            outdoorTemperature: { settable: false, unit: "°C", value: 6 },
          },
        },
        temperatureControl: {
          settable: true,
          value: {
            operationModes: {
              heating: {
                setpoints: {
                  roomTemperature: { settable: true, value: 21, minValue: 10, maxValue: 30, stepValue: 0.5 },
                },
              },
              cooling: {
                setpoints: {
                  roomTemperature: { settable: true, value: 24, minValue: 18, maxValue: 32, stepValue: 0.5 },
                },
              },
            },
          },
        },
      },
    ],
  },
  {
    id: "gw-2",
    isCloudConnectionUp: { settable: false, value: false },
    managementPoints: [
      {
        embeddedId: "climateControl",
        managementPointType: "climateControl",
        name: { value: "" },
        onOffMode: { value: "off" },
        operationMode: { values: ["fanOnly"], value: "fanOnly" },
      },
    ],
  },
];
