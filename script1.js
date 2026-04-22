// Vehicle weights for priority calculation
const vehicleWeights = {
    cars: 1.0,
    trucks: 2.0,
    buses: 2.5,
    motorcycles: 0.7,
    emergency: 5.0
};

// Road priorities
const roadPriority = {
    north: 1.1,  // Main road
    south: 1.1,  // Main road
    east: 1.0,   // Side road
    west: 1.0    // Side road
};

// Algorithm weights
const algorithmWeights = {
    volume: 0.35,
    vehicleType: 0.25,
    queueDynamics: 0.20,
    waitTime: 0.15,
    roadPriority: 0.05
};

class AdaptiveTrafficSignal {
    constructor() {
        this.laneHistory = {
            north: { previousCount: 0, waitTime: 0 },
            south: { previousCount: 0, waitTime: 0 },
            east: { previousCount: 0, waitTime: 0 },
            west: { previousCount: 0, waitTime: 0 }
        };
        this.currentGreenLane = null;
    }

    // Get all vehicle inputs from the form
    getTrafficData() {
        const lanes = ['north', 'south', 'east', 'west'];
        const vehicleTypes = ['cars', 'trucks', 'buses', 'motorcycles', 'emergency'];
        
        const trafficData = {};
        
        lanes.forEach(lane => {
            trafficData[lane] = {
                vehicles: {},
                waitTime: this.laneHistory[lane].waitTime
            };
            
            vehicleTypes.forEach(type => {
                const inputId = `${lane}-${type}`;
                const inputElement = document.getElementById(inputId);
                trafficData[lane].vehicles[type] = parseInt(inputElement.value) || 0;
            });
        });
        
        return trafficData;
    }

    // Calculate total vehicles for a lane
    calculateTotalVehicles(vehicles) {
        return Object.values(vehicles).reduce((sum, count) => sum + count, 0);
    }

    // Calculate vehicle type score
    calculateVehicleTypeScore(vehicles) {
        let score = 0;
        for (const [type, count] of Object.entries(vehicles)) {
            score += count * (vehicleWeights[type] || 1.0);
        }
        return score;
    }

    // Calculate queue dynamics score
    calculateQueueDynamics(laneId, currentCount) {
        const previousCount = this.laneHistory[laneId].previousCount;
        const growthRate = currentCount - previousCount;
        
        // Update history for next calculation
        this.laneHistory[laneId].previousCount = currentCount;
        
        return growthRate;
    }

    // Calculate lane score
    calculateLaneScore(laneId, trafficData) {
        const data = trafficData[laneId];
        const totalVehicles = this.calculateTotalVehicles(data.vehicles);
        
        let score = 0;
        
        // 1. Volume Score (35%)
        const volumeScore = totalVehicles;
        score += volumeScore * algorithmWeights.volume;
        
        // 2. Vehicle Type Score (25%)
        const typeScore = this.calculateVehicleTypeScore(data.vehicles);
        score += typeScore * algorithmWeights.vehicleType;
        
        // 3. Queue Dynamics Score (20%)
        const queueScore = this.calculateQueueDynamics(laneId, totalVehicles);
        score += queueScore * algorithmWeights.queueDynamics;
        
        // 4. Wait Time Score (15%)
        const waitScore = data.waitTime || 0;
        score += waitScore * algorithmWeights.waitTime;
        
        // 5. Road Priority Multiplier (5%)
        score *= roadPriority[laneId];
        
        return Math.max(score, 0); // Ensure score is not negative
    }

    // Calculate green time based on traffic
    calculateGreenTime(laneData, laneScore) {
        const baseTime = 15; // Minimum green time
        const maxTime = 90;  // Maximum green time
        
        // Calculate time needed to clear vehicles
        let clearingTime = 0;
        const clearingRates = {
            cars: 2.5,      // seconds per car
            trucks: 3.5,    // seconds per truck
            buses: 4.0,     // seconds per bus
            motorcycles: 2.0, // seconds per motorcycle
            emergency: 3.0   // seconds per emergency vehicle
        };
        
        for (const [type, count] of Object.entries(laneData.vehicles)) {
            clearingTime += count * (clearingRates[type] || 2.5);
        }
        
        // Add bonus for high score (congestion)
        const congestionBonus = Math.min(laneScore * 0.1, 15);
        
        const calculatedTime = baseTime + clearingTime + congestionBonus;
        
        return Math.min(Math.max(calculatedTime, baseTime), maxTime);
    }

    // Make decision about which lane gets green light
    decideGreenSignal(trafficData) {
        const lanes = ['north', 'south', 'east', 'west'];
        const scores = {};
        const scoreBreakdown = {};
        
        // Calculate scores for all lanes
        lanes.forEach(lane => {
            scores[lane] = this.calculateLaneScore(lane, trafficData);
            
            // Store breakdown for display
            scoreBreakdown[lane] = {
                volume: this.calculateTotalVehicles(trafficData[lane].vehicles) * algorithmWeights.volume,
                vehicleType: this.calculateVehicleTypeScore(trafficData[lane].vehicles) * algorithmWeights.vehicleType,
                queueDynamics: this.calculateQueueDynamics(lane, this.calculateTotalVehicles(trafficData[lane].vehicles)) * algorithmWeights.queueDynamics,
                waitTime: (trafficData[lane].waitTime || 0) * algorithmWeights.waitTime,
                total: scores[lane]
            };
        });
        
        // Find winning lane (highest score)
        let winningLane = lanes[0];
        let highestScore = scores[winningLane];
        
        for (const lane of lanes) {
            if (scores[lane] > highestScore) {
                highestScore = scores[lane];
                winningLane = lane;
            }
        }
        
        // Calculate green time for winning lane
        const greenTime = this.calculateGreenTime(trafficData[winningLane], highestScore);
        
        // Update wait times
        this.updateWaitTimes(winningLane);
        
        return {
            greenLane: winningLane,
            greenTime: Math.round(greenTime),
            scores: scores,
            breakdown: scoreBreakdown,
            explanation: this.generateExplanation(winningLane, scores, trafficData, scoreBreakdown)
        };
    }

    // Update wait times for all lanes
    updateWaitTimes(greenLane) {
        const lanes = ['north', 'south', 'east', 'west'];
        
        lanes.forEach(lane => {
            if (lane === greenLane) {
                // Reset wait time for lane that got green
                this.laneHistory[lane].waitTime = 0;
            } else {
                // Increase wait time for other lanes
                this.laneHistory[lane].waitTime += 1;
            }
        });
    }

    // Generate explanation for the decision
    generateExplanation(winningLane, scores, trafficData, breakdown) {
        const lanes = ['north', 'south', 'east', 'west'];
        const vehicleNames = {
            cars: "cars",
            trucks: "trucks", 
            buses: "buses",
            motorcycles: "motorcycles",
            emergency: "emergency vehicles"
        };
        
        let explanation = `🚦 <strong>${winningLane.toUpperCase()}</strong> lane gets green light because:`;
        
        // Find the main reasons
        const reasons = [];
        const winningBreakdown = breakdown[winningLane];
        
        if (winningBreakdown.volume > 0) {
            const totalVehicles = this.calculateTotalVehicles(trafficData[winningLane].vehicles);
            reasons.push(`it has ${totalVehicles} vehicles`);
        }
        
        // Check for special vehicles
        const specialVehicles = [];
        for (const [type, count] of Object.entries(trafficData[winningLane].vehicles)) {
            if (count > 0 && vehicleWeights[type] > 1.0) {
                specialVehicles.push(`${count} ${vehicleNames[type]}`);
            }
        }
        if (specialVehicles.length > 0) {
            reasons.push(`it has ${specialVehicles.join(', ')} (higher priority)`);
        }
        
        if (winningBreakdown.waitTime > 0) {
            reasons.push(`vehicles have been waiting for ${trafficData[winningLane].waitTime} cycles`);
        }
        
        if (winningBreakdown.queueDynamics > 0) {
            reasons.push("traffic is rapidly increasing");
        }
        
        explanation += `<br>• ${reasons.join('<br>• ')}`;
        
        // Add comparison with other lanes
        const otherLanes = lanes.filter(lane => lane !== winningLane);
        const closestCompetitor = otherLanes.reduce((a, b) => scores[a] > scores[b] ? a : b);
        
        explanation += `<br><br>🏆 <strong>${winningLane.toUpperCase()}</strong> scored ${scores[winningLane].toFixed(2)} vs ${scores[closestCompetitor].toFixed(2)} for ${closestCompetitor.toUpperCase()}`;
        
        return explanation;
    }

    // Display the results on the webpage
    displayResults(result) {
        // Show results section
        document.getElementById('results').style.display = 'block';
        
        // Update green lane display
        document.getElementById('green-lane-display').textContent = result.greenLane.toUpperCase();
        document.getElementById('green-time-display').textContent = result.greenTime;
        
        // Update scores display
        const scoresDisplay = document.getElementById('scores-display');
        scoresDisplay.innerHTML = '';
        
        for (const [lane, score] of Object.entries(result.scores)) {
            const scoreItem = document.createElement('div');
            scoreItem.className = 'score-item';
            scoreItem.innerHTML = `
                <strong>${lane.toUpperCase()}:</strong> ${score.toFixed(2)} points
                <br><small>Volume: ${result.breakdown[lane].volume.toFixed(1)} | 
                Type: ${result.breakdown[lane].vehicleType.toFixed(1)} | 
                Wait: ${result.breakdown[lane].waitTime.toFixed(1)}</small>
            `;
            scoresDisplay.appendChild(scoreItem);
        }
        
        // Update explanation
        document.getElementById('explanation-text').innerHTML = result.explanation;
        
        // Update traffic lights animation
        this.animateTrafficLights(result.greenLane, result.greenTime);
    }

    // Animate the traffic lights
    animateTrafficLights(greenLane, greenTime) {
        const lanes = ['north', 'south', 'east', 'west'];
        
        // Reset all lights
        lanes.forEach(lane => {
            document.getElementById(`${lane}-red`).classList.remove('active');
            document.getElementById(`${lane}-yellow`).classList.remove('active');
            document.getElementById(`${lane}-green`).classList.remove('active');
            
            // Set all to red initially
            document.getElementById(`${lane}-red`).classList.add('active');
        });
        
        // Show yellow transition for previous green lane if exists
        if (this.currentGreenLane && this.currentGreenLane !== greenLane) {
            const previousLight = document.getElementById(`${this.currentGreenLane}-green`);
            const previousYellow = document.getElementById(`${this.currentGreenLane}-yellow`);
            
            previousLight.classList.remove('active');
            previousYellow.classList.add('active');
            
            // After yellow, set to red
            setTimeout(() => {
                previousYellow.classList.remove('active');
                document.getElementById(`${this.currentGreenLane}-red`).classList.add('active');
                
                // Then set the new green light
                this.setGreenLight(greenLane, greenTime);
            }, 3000); // 3 seconds yellow
        } else {
            // Directly set green light if no previous
            this.setGreenLight(greenLane, greenTime);
        }
        
        this.currentGreenLane = greenLane;
    }

    // Set green light and start countdown
    setGreenLight(lane, duration) {
        // Set red for all lanes
        const lanes = ['north', 'south', 'east', 'west'];
        lanes.forEach(l => {
            document.getElementById(`${l}-red`).classList.add('active');
            document.getElementById(`${l}-yellow`).classList.remove('active');
            document.getElementById(`${l}-green`).classList.remove('active');
        });
        
        // Set green for the winning lane
        document.getElementById(`${lane}-red`).classList.remove('active');
        document.getElementById(`${lane}-green`).classList.add('active');
        
        // You could add a countdown timer here if needed
        console.log(`🟢 ${lane.toUpperCase()} light: ${duration} seconds`);
    }
}

// Initialize the traffic signal system
const trafficSignal = new AdaptiveTrafficSignal();

// Set up the calculate button
document.getElementById('calculate-btn').addEventListener('click', function() {
    // Get traffic data from form
    const trafficData = trafficSignal.getTrafficData();
    
    // Make decision
    const result = trafficSignal.decideGreenSignal(trafficData);
    
    // Display results
    trafficSignal.displayResults(result);
    
    // Scroll to results
    document.getElementById('results').scrollIntoView({ behavior: 'smooth' });
});

// Add some sample data button for testing
function loadSampleData() {
    const sampleData = {
        'north-cars': 8,
        'north-trucks': 2,
        'south-cars': 12,
        'east-cars': 3,
        'west-cars': 5,
        'west-emergency': 1
    };
    
    for (const [id, value] of Object.entries(sampleData)) {
        const element = document.getElementById(id);
        if (element) {
            element.value = value;
        }
    }
}

// Add sample button to HTML or call this function in console for testing
// You can add this to your HTML if you want a sample data button:
// <button onclick="loadSampleData()" style="margin: 10px;">Load Sample Data</button>

console.log("🚦 Adaptive Traffic Signal System Loaded!");
console.log("💡 Tip: You can call loadSampleData() in console to test with sample data");
