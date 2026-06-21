document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('csvFileInput');
    const statusText = document.getElementById('file-status');
    const graphList = document.getElementById('graph-list');
    const chartContainer = document.getElementById('chart-container');
    const defaultCsvPath = 'temp-data-actual.csv';

    let globalData = [];
    let globalLabels = [];
    let sensorPrefixes = [];
    let currentChart = null;
    let dataFields = [];

    
    fetch(defaultCsvPath)
        .then(response => {
            if (!response.ok) throw new Error("File not found or CORS error");
            return response.text();
        })
        .then(csvText => {
            statusText.textContent = "Data auto-loaded.";
            processData(csvText);
        })
        .catch(err => {
            console.log("Could not fetch CSV automatically. Please upload manually.", err);
            statusText.textContent = "Please upload CSV file.";
            document.getElementById('loader').textContent = "Awaiting CSV upload...";
        });

    fileInput.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (file) {
            statusText.textContent = `Loading ${file.name}...`;
            
            const reader = new FileReader();
            reader.onload = (e) => {
                const text = e.target.result;
                statusText.textContent = `Loaded ${file.name}`;
                processData(text);
            };
            reader.readAsText(file);
        }
    });

    function processData(csvText) {
        Papa.parse(csvText, {
            header: true,
            dynamicTyping: true,
            skipEmptyLines: true,
            complete: function(results) {
                prepareData(results.data, results.meta.fields);
            }
        });
    }

    function prepareData(data, fields) {
        if (data.length === 0) {
            chartContainer.innerHTML = '<div class="loader">No data found in CSV.</div>';
            return;
        }

        globalData = data;
        dataFields = fields;

        
        const timeField = fields.includes('time_local') ? 'time_local' : (fields.includes('time_utc') ? 'time_utc' : fields[0]);
        
        
        globalLabels = data.map(row => {
            const dateStr = row[timeField];
            if (!dateStr) return '';
            const d = new Date(dateStr);
            if (isNaN(d)) return String(dateStr).split('T')[1]?.substring(0, 5) || dateStr;
            return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
        });

        //pair
        const prefixes = new Set();
        fields.forEach(f => {
            if (f.match(/^P\d+[AB]$/i)) { 
                const prefix = f.slice(0, -1).toUpperCase();
                prefixes.add(prefix);
            }
        });

        sensorPrefixes = Array.from(prefixes).sort((a, b) => {
            const numA = parseInt(a.replace(/\D/g, ''));
            const numB = parseInt(b.replace(/\D/g, ''));
            return numA - numB;
        });

        if (sensorPrefixes.length === 0) {
            chartContainer.innerHTML = '<div class="loader">No sensor data (P0A, P0B, etc.) found in CSV.</div>';
            return;
        }

        renderSidebar();
        
        // Select and render the first chart by default
        renderChart(sensorPrefixes[0]);
    }

    function renderSidebar() {
        graphList.innerHTML = '';
        sensorPrefixes.forEach((prefix, index) => {
            const li = document.createElement('li');
            li.textContent = `Sensor ${prefix}`;
            
            // Mark first item as active
            if (index === 0) {
                li.classList.add('active');
            }
            
            li.addEventListener('click', () => {
                // Remove active class from all
                document.querySelectorAll('#graph-list li').forEach(el => el.classList.remove('active'));
                // Add active class to clicked
                li.classList.add('active');
                
                // Render that chart
                renderChart(prefix);
            });
            graphList.appendChild(li);
        });
    }

    function renderChart(prefix) {
        const fieldA = dataFields.find(f => f.toUpperCase() === `${prefix}A`);
        const fieldB = dataFields.find(f => f.toUpperCase() === `${prefix}B`);

        if (!fieldA || !fieldB) return;

        const dataA = globalData.map(row => row[fieldA]);
        const dataB = globalData.map(row => row[fieldB]);

        chartContainer.innerHTML = ''; // Clear container

        const heading = document.createElement('h2');
        heading.className = 'chart-title';
        heading.textContent = `Sensor ${prefix} (A vs B)`;
        chartContainer.appendChild(heading);

        const wrapper = document.createElement('div');
        wrapper.className = 'chart-wrapper';
        
        const canvas = document.createElement('canvas');
        wrapper.appendChild(canvas);
        chartContainer.appendChild(wrapper);

        const ctx = canvas.getContext('2d');

        if (currentChart) {
            currentChart.destroy(); // Destroy previous chart if it exists
        }

        currentChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: globalLabels,
                datasets: [
                    {
                        label: fieldA,
                        data: dataA,
                        borderColor: '#007bff', // Solid Blue
                        backgroundColor: 'rgba(0, 123, 255, 0.1)',
                        borderWidth: 2,
                        pointRadius: 2,
                        fill: false
                    },
                    {
                        label: fieldB,
                        data: dataB,
                        borderColor: '#dc3545', // Solid Red
                        backgroundColor: 'rgba(220, 53, 69, 0.1)',
                        borderWidth: 2,
                        pointRadius: 2,
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                scales: {
                    x: {
                        ticks: {
                            maxTicksLimit: 10
                        }
                    },
                    y: {
                        beginAtZero: false,
                        title: {
                            display: true,
                            text: 'Temperature (°C)'
                        }
                    }
                }
            }
        });
    }
});
