pipeline {
    agent any

    environment {
        QUAY_ORG      = 'khanyisa_mdze'
        IMAGE_SERVER  = "quay.io/${QUAY_ORG}/apiflow-studio-server"
        IMAGE_WEB     = "quay.io/${QUAY_ORG}/apiflow-studio-web"
        IMAGE_TAG     = "${env.GIT_COMMIT.take(7)}"
        OPENSHIFT_NS  = 'khanyisa-mdze-dev'
        OPENSHIFT_API = 'https://api.rm1.0a51.p1.openshiftapps.com:6443'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install & Build') {
            steps {
                sh 'node --version'
                sh 'npm ci'
                sh 'npm run build -w apps/server'
                sh 'npm run build -w apps/web'
            }
        }

        stage('Docker Build') {
            steps {
                sh "docker build -f apps/server/Dockerfile -t ${IMAGE_SERVER}:${IMAGE_TAG} -t ${IMAGE_SERVER}:latest ."
                sh "docker build -f apps/web/Dockerfile -t ${IMAGE_WEB}:${IMAGE_TAG} -t ${IMAGE_WEB}:latest ."
            }
        }

        stage('Push to Quay') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'quay-token',
                    usernameVariable: 'QUSER',
                    passwordVariable: 'QPASS'
                )]) {
                    sh "docker login quay.io -u $QUSER -p $QPASS"
                    sh "docker push ${IMAGE_SERVER}:${IMAGE_TAG}"
                    sh "docker push ${IMAGE_SERVER}:latest"
                    sh "docker push ${IMAGE_WEB}:${IMAGE_TAG}"
                    sh "docker push ${IMAGE_WEB}:latest"
                }
            }
        }

        stage('Deploy to OpenShift') {
            when {
                branch 'main'
            }
            steps {
                withCredentials([string(
                    credentialsId: 'sandbox-openshift-token2',
                    variable: 'OC_TOKEN'
                )]) {
                    sh "oc login ${OPENSHIFT_API} --token=${OC_TOKEN} --insecure-skip-tls-verify=true"
                    sh "oc project ${OPENSHIFT_NS}"
                    sh "oc apply -f deploy/server.yaml"
                    sh "oc apply -f deploy/web.yaml"
                    sh "oc set image deployment/apiflow-server server=${IMAGE_SERVER}:${IMAGE_TAG} -n ${OPENSHIFT_NS}"
                    sh "oc set image deployment/apiflow-web web=${IMAGE_WEB}:${IMAGE_TAG} -n ${OPENSHIFT_NS}"
                    sh "oc rollout status deployment/apiflow-server -n ${OPENSHIFT_NS} --timeout=180s"
                    sh "oc rollout status deployment/apiflow-web -n ${OPENSHIFT_NS} --timeout=180s"
                }
            }
        }
    }

    post {
        success {
            echo "Deployed ${IMAGE_TAG} to ${OPENSHIFT_NS}"
        }
        failure {
            echo "Pipeline failed for ${IMAGE_TAG}"
        }
    }
}